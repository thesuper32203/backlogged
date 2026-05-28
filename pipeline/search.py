import logging
import os
import requests

log = logging.getLogger(__name__)

QUALITY_LICENSES = {"MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause"}


def _headers() -> dict:
    return {
        "Authorization": f"token {os.getenv('GITHUB_TOKEN')}",
        "Accept": "application/vnd.github+json",
    }


def search_quality_repos(language: str = "python", per_page: int = 30) -> list[dict]:
    url = "https://api.github.com/search/repositories"
    params = {
        "q": f"language:{language} stars:500..20000 forks:>50",
        "sort": "stars",
        "order": "desc",
        "per_page": per_page,
    }
    resp = requests.get(url, headers=_headers(), params=params)
    resp.raise_for_status()
    return resp.json()["items"]


def passes_quality_filter(repo: dict) -> bool:
    from datetime import datetime, timedelta, timezone

    name = repo.get("full_name", "?")

    license_info = repo.get("license") or {}
    spdx = license_info.get("spdx_id")
    if spdx not in QUALITY_LICENSES:
        log.debug("  SKIP %s — license %s not in allowlist", name, spdx)
        return False
    if repo.get("archived"):
        log.debug("  SKIP %s — archived", name)
        return False
    if repo.get("fork"):
        log.debug("  SKIP %s — is a fork", name)
        return False
    stars = repo.get("stargazers_count", 0)
    if not (500 <= stars <= 20000):
        log.debug("  SKIP %s — stars out of range (%d)", name, stars)
        return False
    if repo.get("forks_count", 0) < 50:
        log.debug("  SKIP %s — too few forks (%d)", name, repo.get("forks_count", 0))
        return False
    if not repo.get("has_issues"):
        log.debug("  SKIP %s — issues disabled", name)
        return False
    if repo.get("open_issues_count", 0) == 0:
        log.debug("  SKIP %s — zero open issues", name)
        return False
    if not repo.get("description"):
        log.debug("  SKIP %s — no description", name)
        return False

    pushed_at = repo.get("pushed_at", "")
    if pushed_at:
        pushed = datetime.fromisoformat(pushed_at.replace("Z", "+00:00"))
        if pushed < datetime.now(timezone.utc) - timedelta(days=365):
            log.debug("  SKIP %s — not pushed in 365 days", name)
            return False

    return True


_ENTRYPOINT_NAMES = {
    "main.py", "app.py", "index.js", "server.js", "main.go", "main.java",
    "manage.py", "cli.py", "run.py", "wsgi.py", "asgi.py", "__main__.py",
    "setup.py", "pyproject.toml", "package.json", "cargo.toml", "go.mod",
    "makefile", "dockerfile",
}


def has_good_structure(files: list[dict]) -> bool:
    if not (10 <= len(files) <= 300):
        return False

    paths = [f["path"] for f in files]
    lower_paths = [p.lower() for p in paths]
    basenames = {p.lower().split("/")[-1] for p in paths}

    has_tests = any(
        p.startswith("test") or p.startswith("spec") or "/test" in p or "/spec" in p
        for p in lower_paths
    )
    has_readme = any(p.startswith("readme") for p in lower_paths)
    has_entrypoint = bool(basenames & _ENTRYPOINT_NAMES)

    checks_passed = sum([has_tests, has_readme, has_entrypoint])
    if checks_passed < 2:
        log.debug(
            "  Structure: tests=%s readme=%s entrypoint=%s",
            has_tests, has_readme, has_entrypoint,
        )

    # require at least 2 of 3 — entrypoint alone shouldn't disqualify a good library
    return checks_passed >= 2


if __name__ == "__main__":
    import argparse
    from dotenv import load_dotenv, find_dotenv
    load_dotenv(find_dotenv())

    parser = argparse.ArgumentParser(description="Search GitHub for quality repos")
    parser.add_argument("--language", default="python")
    parser.add_argument("--limit", type=int, default=30)
    args = parser.parse_args()

    repos = search_quality_repos(language=args.language, per_page=args.limit)
    passed = [r for r in repos if passes_quality_filter(r)]

    print(f"Fetched {len(repos)} repos, {len(passed)} passed quality filter\n")
    for r in passed:
        license_id = (r.get("license") or {}).get("spdx_id", "?")
        print(f"  {r['full_name']:50s}  ⭐{r['stargazers_count']:>6}  🍴{r['forks_count']:>5}  [{license_id}]")
