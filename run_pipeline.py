import logging
import os
import time

import psycopg2
from dotenv import find_dotenv, load_dotenv

from pipeline.db import TicketValidationError, insert_challenge
from pipeline.explainer import explain_repo
from pipeline.fetcher import fetch_repo_files
from pipeline.search import has_good_structure, passes_quality_filter, search_quality_repos
from pipeline.ticket_gen import generate_tickets

load_dotenv(find_dotenv())
logging.basicConfig(level=logging.DEBUG, format="%(levelname)s %(message)s")
# silence noisy HTTP-level logs from requests/urllib3/httpx/httpcore
logging.getLogger("urllib3").setLevel(logging.WARNING)
logging.getLogger("requests").setLevel(logging.WARNING)
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)
log = logging.getLogger(__name__)


def _banner(msg: str) -> None:
    print(f"\n{'─' * 60}\n  {msg}\n{'─' * 60}")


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
    _banner("Connecting to database...")
    conn = psycopg2.connect(os.environ["DATABASE_URL"])
    log.info("Database connection established")

    _banner("Searching GitHub for quality Python repos...")
    repos = search_quality_repos(language="python")
    log.info("Found %d repos from GitHub search", len(repos))

    for i, repo in enumerate(repos, 1):
        name = repo["full_name"]
        print(f"\n[{i}/{len(repos)}] Processing {name} ★{repo.get('stargazers_count', 0)}")

        if _already_ingested(conn, repo["owner"]["login"], repo["name"]):
            log.info("  SKIP %s — already ingested", name)
            continue

        if not passes_quality_filter(repo):
            log.info("  SKIP %s — failed quality filter", name)
            _record_skip(conn, repo, "failed_quality")
            continue
        log.info("  ✓ quality filter passed")

        log.info("  Fetching files from GitHub...")
        files = fetch_repo_files(repo["owner"]["login"], repo["name"])
        log.info("  Fetched %d files (%s chars total)", len(files), f"{sum(len(f['content']) for f in files):,}")

        if not has_good_structure(files):
            log.info("  SKIP %s — poor structure (needs tests + readme + entrypoint)", name)
            _record_skip(conn, repo, "failed_structure")
            continue
        log.info("  ✓ structure check passed")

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

        print(f"  ✅ Ingested {name} — {inserted}/{len(tickets)} tickets added")

        wait = 30
        for remaining in range(wait, 0, -5):
            print(f"\r  Waiting {remaining}s before next repo...  ", end="", flush=True)
            time.sleep(5)
        print()

    conn.close()
    _banner("Pipeline complete")


if __name__ == "__main__":
    main()
