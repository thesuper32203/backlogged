import base64
import logging
import os
import requests

log = logging.getLogger(__name__)


def _headers() -> dict:
    return {
        "Authorization": f"token {os.getenv('GITHUB_TOKEN')}",
        "Accept": "application/vnd.github+json",
    }

SKIP_PREFIXES = (".git", "node_modules", "__pycache__", "dist", "build")
SKIP_EXTENSIONS = (
    ".lock", ".png", ".jpg", ".jpeg", ".gif", ".svg",
    ".ico", ".woff", ".woff2", ".ttf", ".eot", ".webp",
)
MAX_FILE_BYTES = 100_000

_FRONTEND_SKIP_PREFIXES = SKIP_PREFIXES + (
    ".next", "coverage", "storybook-static", "public",
    "__tests__", "cypress", "e2e", "playwright", "out",
)
_FRONTEND_SKIP_BASENAME_FRAGMENTS = (".test.", ".spec.", ".stories.", ".story.")

# Entry points Sandpack can boot from
_SANDPACK_ENTRY_PATHS = {
    "src/index.tsx", "src/index.jsx", "src/index.ts", "src/index.js",
    "src/App.tsx", "src/App.jsx", "src/app.tsx", "src/app.jsx",
    "src/main.ts", "src/main.js", "src/main.tsx", "src/main.jsx",
    "index.html", "src/index.html",
}


def validate_sandpack_entry(files: list[dict]) -> bool:
    """Return True if fetched files contain at least one Sandpack entry point."""
    return bool({f["path"] for f in files} & _SANDPACK_ENTRY_PATHS)


def fetch_repo_files(owner: str, repo: str, branch: str = "HEAD", mode: str = "default") -> list[dict]:
    tree_url = f"https://api.github.com/repos/{owner}/{repo}/git/trees/{branch}?recursive=1"
    log.info("    Fetching tree for %s/%s @ %s", owner, repo, branch)
    resp = requests.get(tree_url, headers=_headers())
    resp.raise_for_status()
    tree = resp.json().get("tree", [])
    log.info("    Tree has %d total entries", len(tree))

    picker = _should_fetch_frontend if mode == "frontend" else _should_fetch
    file_cap = 80 if mode == "frontend" else 300

    blobs = [
        item for item in tree
        if item["type"] == "blob" and picker(item["path"]) and item.get("size", 0) <= MAX_FILE_BYTES
    ]
    skipped = len(tree) - len(blobs)
    log.info("    %d blobs to fetch (%d skipped — binary/build/too large)", len(blobs), skipped)

    if len(blobs) > file_cap:
        log.info("    Repo has %d eligible files (>%d cap) — aborting fetch early", len(blobs), file_cap)
        return []

    files = []
    for idx, item in enumerate(blobs, 1):
        if idx % 20 == 0 or idx == len(blobs):
            log.info("    Fetching files... %d/%d", idx, len(blobs))
        content = _fetch_file(owner, repo, item["path"])
        if content is not None:
            files.append({"path": item["path"], "content": content})

    log.info("    Done — %d files successfully fetched", len(files))
    return files


def _should_fetch(path: str) -> bool:
    if any(path.startswith(prefix) for prefix in SKIP_PREFIXES):
        return False
    if any(path.endswith(ext) for ext in SKIP_EXTENSIONS):
        return False
    return True


def _should_fetch_frontend(path: str) -> bool:
    if any(path.startswith(prefix) for prefix in _FRONTEND_SKIP_PREFIXES):
        return False
    if any(path.endswith(ext) for ext in SKIP_EXTENSIONS):
        return False
    basename = path.split("/")[-1].lower()
    if any(frag in basename for frag in _FRONTEND_SKIP_BASENAME_FRAGMENTS):
        return False
    return True


def _fetch_file(owner: str, repo: str, path: str) -> str | None:
    url = f"https://api.github.com/repos/{owner}/{repo}/contents/{path}"
    resp = requests.get(url, headers=_headers())
    if resp.status_code != 200:
        return None
    data = resp.json()
    if data.get("encoding") != "base64":
        return None
    try:
        return base64.b64decode(data["content"]).decode("utf-8", errors="replace")
    except Exception:
        return None


if __name__ == "__main__":
    import argparse
    from dotenv import load_dotenv, find_dotenv
    load_dotenv(find_dotenv())

    parser = argparse.ArgumentParser(description="Fetch files from a GitHub repo")
    parser.add_argument("owner")
    parser.add_argument("repo")
    parser.add_argument("--branch", default="HEAD")
    args = parser.parse_args()

    files = fetch_repo_files(args.owner, args.repo, branch=args.branch)
    print(f"Fetched {len(files)} files from {args.owner}/{args.repo}\n")
    for f in files:
        print(f"  {f['path']:60s}  {len(f['content']):>6} chars")
