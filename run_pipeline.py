import argparse
import logging
import os
import time

import psycopg2
from dotenv import find_dotenv, load_dotenv

from pipeline.db import TicketValidationError, insert_challenge
from pipeline.explainer import explain_repo
from pipeline.fetcher import fetch_repo_files, validate_sandpack_entry
from pipeline.search import (
    has_good_frontend_structure,
    has_good_structure,
    passes_frontend_quality_filter,
    passes_quality_filter,
    search_frontend_repos,
    search_quality_repos,
    validate_frontend_repo,
)
from pipeline.ticket_gen import generate_tickets

load_dotenv(find_dotenv(), override=True)
logging.basicConfig(level=logging.DEBUG, format="%(levelname)s %(message)s")
# silence noisy HTTP-level logs from requests/urllib3/httpx/httpcore
logging.getLogger("urllib3").setLevel(logging.WARNING)
logging.getLogger("requests").setLevel(logging.WARNING)
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)
log = logging.getLogger(__name__)


def _banner(msg: str) -> None:
    print(f"\n{'-' * 60}\n  {msg}\n{'-' * 60}")


def _already_ingested(conn, owner: str, repo_name: str) -> bool:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT 1 FROM repos WHERE owner = %s AND repo_name = %s LIMIT 1;",
            (owner, repo_name),
        )
        return cur.fetchone() is not None


def _record_skip(conn, repo: dict, status: str) -> None:
    with conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO repos (owner, repo_name, stars, description, language, license, status)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (owner, repo_name) DO NOTHING;
                """,
                (
                    repo["owner"]["login"],
                    repo["name"],
                    repo.get("stargazers_count"),
                    repo.get("description"),
                    repo.get("language"),
                    (repo.get("license") or {}).get("spdx_id"),
                    status,
                ),
            )


def main():
    parser = argparse.ArgumentParser(description="Run the backlogged ingestion pipeline")
    parser.add_argument("--frontend", action="store_true", help="Search for Sandpack-runnable JS/TS repos")
    parser.add_argument("--dry-run", action="store_true", help="Log candidates without writing to DB")
    parser.add_argument("--limit", type=int, default=30, help="Max repos to fetch from GitHub search (default: 30)")
    args = parser.parse_args()

    conn = None
    if not args.dry_run:
        _banner("Connecting to database...")
        conn = psycopg2.connect(os.environ["DATABASE_URL"])
        log.info("Database connection established")

    if args.frontend:
        _banner(f"Searching GitHub for Sandpack-runnable frontend repos (limit={args.limit})...")
        repos = search_frontend_repos(per_page=args.limit)
    else:
        _banner(f"Searching GitHub for quality Python repos (limit={args.limit})...")
        repos = search_quality_repos(language="python", per_page=args.limit)
    log.info("Found %d repos from GitHub search", len(repos))

    for i, repo in enumerate(repos, 1):
        name = repo["full_name"]
        print(f"\n[{i}/{len(repos)}] Processing {name}  stars={repo.get('stargazers_count', 0)}")

        if conn and _already_ingested(conn, repo["owner"]["login"], repo["name"]):
            log.info("  SKIP %s — already ingested", name)
            continue

        quality_ok = (
            passes_frontend_quality_filter(repo)
            if args.frontend
            else passes_quality_filter(repo)
        )
        if not quality_ok:
            log.info("  SKIP %s — failed quality filter", name)
            if conn:
                _record_skip(conn, repo, "failed_quality")
            continue
        log.info("  ✓ quality filter passed")

        if args.frontend:
            passes, reason = validate_frontend_repo(repo["owner"]["login"], repo["name"])
            if not passes:
                log.info("  SKIP %s — %s", name, reason)
                if conn:
                    _record_skip(conn, repo, "failed_sandpack_validation")
                continue
            log.info("  ✓ Sandpack validation passed")

        if args.dry_run:
            license_id = (repo.get("license") or {}).get("spdx_id", "?")
            print(f"  [DRY RUN] would ingest {name}  stars={repo.get('stargazers_count')}  [{license_id}]")
            continue

        log.info("  Fetching files from GitHub...")
        files = fetch_repo_files(
            repo["owner"]["login"], repo["name"],
            mode="frontend" if args.frontend else "default",
        )
        log.info("  Fetched %d files (%s chars total)", len(files), f"{sum(len(f['content']) for f in files):,}")

        structure_ok = (
            has_good_frontend_structure(files)
            if args.frontend
            else has_good_structure(files)
        )
        if not structure_ok:
            log.info("  SKIP %s — poor structure", name)
            _record_skip(conn, repo, "failed_structure")
            continue
        log.info("  ✓ structure check passed")

        if args.frontend and not validate_sandpack_entry(files):
            log.info("  SKIP %s — no Sandpack entry point in fetched files", name)
            _record_skip(conn, repo, "failed_sandpack_entry")
            continue

        log.info("  Running ExplainThisRepo...")
        explain_md = explain_repo(
            repo["owner"]["login"], repo["name"], output_path="explain_out.md"
        )
        log.info("  Explanation: %d chars", len(explain_md))

        log.info("  Generating tickets via LLM...")
        tickets = generate_tickets(explain_md, files)
        if not tickets:
            log.warning("  No tickets generated for %s — skipping", name)
            _record_skip(conn, repo, "no_tickets")
            continue
        log.info("  Generated %d tickets", len(tickets))

        inserted = 0
        for j, ticket in enumerate(tickets, 1):
            wanted_paths = {f["path"] for f in ticket["files"]}
            relevant_files = [f for f in files if f["path"] in wanted_paths]
            log.info("  [%d/%d] Inserting: %s (%s/%s/%s)",
                     j, len(tickets), ticket["title"],
                     ticket.get("type"), ticket.get("surface"), ticket.get("difficulty"))

            try:
                slug = insert_challenge(conn, repo, ticket, relevant_files, explain_md)
            except TicketValidationError as e:
                log.warning("  SKIP ticket %d from %s: %s", j, name, e)
                continue

            log.info("  ✓ inserted → %s", slug)
            inserted += 1

        print(f"  Ingested {name} — {inserted}/{len(tickets)} tickets added")

        wait = 30
        for remaining in range(wait, 0, -5):
            print(f"\r  Waiting {remaining}s before next repo...  ", end="", flush=True)
            time.sleep(5)
        print()

    if conn:
        conn.close()
    _banner("Pipeline complete")


if __name__ == "__main__":
    main()
