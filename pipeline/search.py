import base64
import json
import logging
import os
import requests

log = logging.getLogger(__name__)

QUALITY_LICENSES = {"MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause"}

# Files whose presence in a repo disqualifies it for Sandpack (requires server-side build)
_SANDPACK_FAIL_FILES = {
    "next.config.js", "next.config.ts", "next.config.mjs",
    "nuxt.config.js", "nuxt.config.ts",
    "angular.json",
    "remix.config.js",
    "action.yml", "action.yaml",  # GitHub Actions runners
}

# npm deps that indicate a server-side or complex framework (not runnable in Sandpack)
_SANDPACK_FAIL_DEPS = {
    "express", "fastify", "koa", "hapi", "@hapi/hapi",
    "next", "nuxt", "@angular/core",
    "electron", "electron-builder",
    # CLI frameworks — these are Node tools, not browser UIs
    "commander", "yargs", "minimist", "meow", "cac", "clipanion",
}

# Paths that Sandpack can use as an entry point
_SANDPACK_ENTRY_POINTS = {
    "src/index.tsx", "src/index.jsx", "src/index.ts", "src/index.js",
    "src/App.tsx", "src/App.jsx", "src/app.tsx", "src/app.jsx",
    "src/main.ts", "src/main.js", "src/main.tsx", "src/main.jsx",
    "index.html", "src/index.html",
}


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


_FRONTEND_TOPIC_QUERIES = [
    "topic:react-component",
    "topic:react-hooks",
    "topic:vue-components",
    "topic:svelte",
    "topic:vanilla-js",
    "topic:ui-components",
    "topic:frontend",
]


def search_frontend_repos(per_page: int = 30) -> list[dict]:
    """Search GitHub for Sandpack-runnable frontend repos.

    Runs two passes:
    1. Topic-focused queries that target UI/component repos specifically.
    2. Broad JS/TS language search as a fallback to fill remaining slots.
    Results are deduped by full_name.
    """
    url = "https://api.github.com/search/repositories"
    base_filters = "stars:200..8000 size:50..15000 pushed:>2024-01-01"

    seen: set[str] = set()
    results: list[dict] = []

    # Pass 1 — topic queries (better signal for actual UI repos)
    topic_slots = min(per_page, len(_FRONTEND_TOPIC_QUERIES) * 5)
    per_topic = max(1, topic_slots // len(_FRONTEND_TOPIC_QUERIES))
    for topic_q in _FRONTEND_TOPIC_QUERIES:
        params = {
            "q": f"{topic_q} {base_filters}",
            "sort": "stars",
            "order": "desc",
            "per_page": per_topic,
        }
        resp = requests.get(url, headers=_headers(), params=params)
        if resp.status_code != 200:
            continue
        for repo in resp.json().get("items", []):
            if repo["full_name"] not in seen:
                seen.add(repo["full_name"])
                results.append(repo)
        if len(results) >= per_page:
            break

    # Pass 2 — broad language search to fill remaining slots
    remaining = per_page - len(results)
    if remaining > 0:
        half = max(1, remaining // 2)
        for lang in ("javascript", "typescript"):
            params = {
                "q": f"language:{lang} {base_filters}",
                "sort": "stars",
                "order": "desc",
                "per_page": half,
            }
            resp = requests.get(url, headers=_headers(), params=params)
            resp.raise_for_status()
            for repo in resp.json().get("items", []):
                if repo["full_name"] not in seen:
                    seen.add(repo["full_name"])
                    results.append(repo)

    return results[:per_page]


def passes_frontend_quality_filter(repo: dict) -> bool:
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
    if not (200 <= stars <= 8000):
        log.debug("  SKIP %s — stars out of range (%d)", name, stars)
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


def has_good_frontend_structure(files: list[dict]) -> bool:
    return 5 <= len(files) <= 80


def validate_frontend_repo(owner: str, repo: str) -> tuple[bool, str]:
    """Fetch the file tree and check the repo is Sandpack-runnable.
    Returns (passes, reason).
    """
    tree_url = f"https://api.github.com/repos/{owner}/{repo}/git/trees/HEAD?recursive=1"
    resp = requests.get(tree_url, headers=_headers())
    if resp.status_code != 200:
        return False, f"tree fetch failed ({resp.status_code})"

    tree = resp.json().get("tree", [])
    paths = {item["path"] for item in tree if item["type"] == "blob"}

    # Disqualifying files anywhere in the tree
    bad = paths & _SANDPACK_FAIL_FILES
    if bad:
        return False, f"disqualifying file: {next(iter(bad))}"

    # Must have a recognisable Sandpack entry point
    if not (paths & _SANDPACK_ENTRY_POINTS):
        return False, "no Sandpack entry point found"

    # Check package.json deps if present
    if "package.json" in paths:
        pkg_resp = requests.get(
            f"https://api.github.com/repos/{owner}/{repo}/contents/package.json",
            headers=_headers(),
        )
        if pkg_resp.status_code == 200:
            data = pkg_resp.json()
            if data.get("encoding") == "base64":
                try:
                    pkg_text = base64.b64decode(data["content"]).decode("utf-8", errors="replace")
                    pkg = json.loads(pkg_text)
                    all_deps = (
                        set(pkg.get("dependencies", {}).keys())
                        | set(pkg.get("devDependencies", {}).keys())
                    )
                    bad_deps = all_deps & _SANDPACK_FAIL_DEPS
                    if bad_deps:
                        return False, f"disqualifying deps: {bad_deps}"
                    # Repos with a `bin` field are CLI tools, not browser UIs
                    if pkg.get("bin"):
                        return False, "package.json has 'bin' field (CLI tool)"
                except Exception:
                    pass

    return True, "ok"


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
