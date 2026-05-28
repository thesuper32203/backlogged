import json
import logging
import os
import re
import time

log = logging.getLogger(__name__)

_IMAGE_EXT_PAT = r"[^\s\"'()]+\.(?:png|jpe?g|gif|svg|webp|ico|bmp|avif|tiff?)"
_PLACEHOLDER_URL = "https://placehold.co/400x300"


def _replace_image_refs(content: str) -> str:
    """Swap image paths in frontend code with a neutral placeholder URL."""
    # src="./foo.png" or src='foo.png'
    content = re.sub(
        rf'(src=)["\']({_IMAGE_EXT_PAT})["\']',
        rf'\1"{_PLACEHOLDER_URL}"',
        content, flags=re.IGNORECASE,
    )
    # CSS url(...) / url("...") / url('...')
    content = re.sub(
        rf'url\(["\']?({_IMAGE_EXT_PAT})["\']?\)',
        f'url("{_PLACEHOLDER_URL}")',
        content, flags=re.IGNORECASE,
    )
    # import Foo from './foo.png'
    content = re.sub(
        rf'(import\s+\w+\s+from\s+)["\']({_IMAGE_EXT_PAT})["\']',
        rf'\1"{_PLACEHOLDER_URL}"',
        content, flags=re.IGNORECASE,
    )
    # require('./foo.png')
    content = re.sub(
        rf'require\(["\']({_IMAGE_EXT_PAT})["\']?\)',
        f'"{_PLACEHOLDER_URL}"',
        content, flags=re.IGNORECASE,
    )
    return content


# Max chars of file content sent to the LLM per repo.
# ~120k chars ≈ ~30k tokens — fits comfortably in most free-tier context windows.
MAX_FILE_CONTEXT_CHARS = 120_000

# Files whose names suggest they contain core logic — fetched first before the cap.
_PRIORITY_PATTERNS = (
    "main.", "app.", "server.", "index.", "router.", "routes.",
    "views.", "models.", "schema.", "db.", "auth.", "api.",
)


def _trim_files_to_budget(files: list[dict]) -> list[dict]:
    """Return files sorted priority-first, truncated to MAX_FILE_CONTEXT_CHARS total."""
    def priority(f):
        name = os.path.basename(f["path"]).lower()
        return 0 if any(name.startswith(p) for p in _PRIORITY_PATTERNS) else 1

    sorted_files = sorted(files, key=priority)
    selected, total = [], 0
    for f in sorted_files:
        chunk = f["content"][:8_000]  # cap any single file at 8k chars
        total += len(chunk)
        if total > MAX_FILE_CONTEXT_CHARS:
            break
        selected.append({**f, "content": chunk})
    return selected

# ---------------------------------------------------------------------------
# Provider routing
# Set LLM_PROVIDER in .env to: gemini | openrouter | nvidia  (default: gemini)
# Set LLM_MODEL   in .env to override the default model for the chosen provider
# ---------------------------------------------------------------------------

_PROVIDER_DEFAULTS = {
    "gemini":     "gemini-2.5-flash",
    "openrouter": "meta-llama/llama-3.3-70b-instruct",
    "nvidia":     "meta/llama-3.3-70b-instruct",
}

_PROVIDER_BASE_URLS = {
    "openrouter": "https://openrouter.ai/api/v1",
    "nvidia":     "https://integrate.api.nvidia.com/v1",
}

_PROVIDER_API_KEY_ENV = {
    "gemini":     "GEMINI_API_KEY",
    "openrouter": "OPENROUTER_API_KEY",
    "nvidia":     "NVIDIA_API_KEY",
}


def _build_client():
    provider = os.getenv("LLM_PROVIDER", "gemini").lower()

    if provider == "gemini":
        from google import genai as _genai
        return provider, _genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

    from openai import OpenAI
    return provider, OpenAI(
        api_key=os.getenv(_PROVIDER_API_KEY_ENV[provider]),
        base_url=_PROVIDER_BASE_URLS[provider],
    )


def _call_llm(client, provider: str, prompt: str) -> str:
    model = os.getenv("LLM_MODEL") or _PROVIDER_DEFAULTS[provider]
    max_wait = 360  # never sleep more than 6 minutes per attempt

    while True:
        try:
            if provider == "gemini":
                response = client.models.generate_content(model=model, contents=prompt)
                return response.text

            response = client.chat.completions.create(
                model=model,
                messages=[{"role": "user", "content": prompt}],
            )
            return response.choices[0].message.content

        except Exception as e:
            wait = _parse_rate_limit_wait(e)
            if wait is None:
                raise
            wait = min(wait, max_wait)
            log.warning("Rate limited — sleeping %ds then retrying...", wait)
            for remaining in range(wait, 0, -10):
                print(f"\r  Rate limit: resuming in {remaining}s...  ", end="", flush=True)
                time.sleep(min(10, remaining))
            print()


def _parse_rate_limit_wait(exc: Exception) -> int | None:
    """Return seconds to wait if exc is a rate-limit error, else None."""
    msg = str(exc).lower()
    if "429" not in msg and "rate" not in msg and "quota" not in msg:
        return None

    # Try to pull the suggested retry delay out of the error message.
    import re
    match = re.search(r"retry.{0,20}?(\d+)\s*s", msg)
    if match:
        return int(match.group(1)) + 5  # small buffer
    return 60  # safe default

SYSTEM_PROMPT = """You are a senior engineer seeding a platform where junior developers practice
fixing real engineering tickets. You will be given a structured explanation of
a codebase and its files. Generate realistic tickets that a junior dev could
complete by modifying 1-3 files.

Each ticket must:
- Be based on something that could realistically appear in a real PR
- Have unambiguous acceptance criteria
- Be scoped tightly enough that the fix is achievable in under an hour
- Not require running the application or external services to verify"""

USER_PROMPT_TEMPLATE = """Codebase explanation:
{explain_md}

Relevant files:
{file_contents}

Generate 5 engineering tickets. Respond ONLY in JSON with no preamble.

Each ticket has TWO orthogonal classifications:
- `type` — the KIND of work: "bug" | "feature" | "refactor" | "edge_case"
- `surface` — the EXECUTION layer the user's code runs on: "frontend" | "backend" | "fullstack"

For every file the user needs, decide whether it is editable (the user must
modify it to solve the ticket) or read-only (shown for context only — imports,
types, components the user must use as-is). At least one file must be editable.

If `surface` is "frontend" or "fullstack", set `sandpack_template` to one of:
"static", "react", "react-ts", "vue", "svelte", "vanilla", and emit `scenarios`.
If `surface` is "backend" or "fullstack", set `backend_language` to one of:
"python", "javascript", "java", "go", "cpp", and emit `test_cases`.

For `difficulty`, pick "easy" | "medium" | "hard" by weighing THREE axes together:
  1. technical complexity   — algorithms, framework depth, surface area touched
  2. domain knowledge       — does the user need business context to solve it?
  3. requirement ambiguity  — is the acceptance criterion crisp or fuzzy?
A ticket that is medium on all three is "medium". A ticket that MAXES any single
axis is "hard". A ticket that is low on all three is "easy". Do not collapse to
"easy" just because the code change is small — domain or ambiguity alone can
push a 1-line fix to "medium" or "hard".
For "fullstack" tickets the FRONTEND `scenarios[i].mock_api.body` MUST byte-equal
the BACKEND `test_cases[j].payload.expected_body` of the matching response — the
user mocks what the backend produces, so they can't drift.

GRADING PAYLOAD

- A `scenario` plays one user story through the rendered UI:
  - `mock_api` — canned fetch response (status + body) injected before user code runs
  - `setup` — OPTIONAL pre-fill of inputs
  - `action` — "click" | "submit" | "load", with `selector` when applicable
  - `checks` — DOM assertions. Every check across every scenario must pass.
  - Check `type` MUST be one of: "visible", "hidden", "contains", "empty-or-hidden", "value", "count".
  - Every check needs a human-readable `label` — it renders next to the pass/fail
    icon in the workspace results panel.
  - Emit at least one happy-path scenario AND at least one failure-path scenario.

- A `test_case` runs against the user's backend code in Judge0:
  - `kind: "stdio"` → `payload: {{ input, expected }}`
  - `kind: "http"`  → `payload: {{ request: {{method,path,headers,body}}, expected_status, expected_body }}`
  - `hidden: true` cases run on every submission but their expected output is
    never sent to the client. Hide AT LEAST ONE case per ticket.

[
  {{
    "title": "...",
    "description": "...",
    "acceptance_criteria": "...",
    "files": [
      {{ "path": "src/auth.py", "editable": true }},
      {{ "path": "src/models/user.py", "editable": false }}
    ],
    "difficulty": "easy | medium | hard",
    "type": "bug | feature | refactor | edge_case",
    "surface": "frontend | backend | fullstack",
    "sandpack_template": "react | null",
    "backend_language":  "python | null",

    "scenarios": [
      {{
        "name": "Button submits form correctly",
        "mock_api": {{ "status": 200, "body": {{ "success": true }} }},
        "setup":    [ {{ "selector": "#username", "value": "john_doe" }} ],
        "action":   {{ "type": "click", "selector": "#submit-btn" }},
        "checks": [
          {{ "selector": "#success-msg", "type": "visible", "label": "Success message shown" }},
          {{ "selector": "#error-msg",   "type": "hidden",  "label": "Error message hidden"  }}
        ]
      }}
    ],

    "test_cases": [
      {{
        "kind": "http",
        "hidden": false,
        "payload": {{
          "request": {{ "method": "GET", "path": "/api/dashboard" }},
          "expected_status": 200,
          "expected_body":   {{ "revenue": 42000, "users": 318 }}
        }}
      }}
    ]
  }}
]

Omit `scenarios` (or set it to []) when surface is "backend".
Omit `test_cases` (or set it to []) when surface is "frontend"."""


def generate_tickets(explain_md: str, files: list[dict], retries: int = 1) -> list[dict]:
    provider, client = _build_client()
    trimmed = _trim_files_to_budget(files)
    if len(trimmed) < len(files):
        log.info("Trimmed file list from %d to %d files to fit token budget", len(files), len(trimmed))
    file_contents = "\n\n".join(f"### {f['path']}\n{_replace_image_refs(f['content'])}" for f in trimmed)
    prompt = f"{SYSTEM_PROMPT}\n\n{USER_PROMPT_TEMPLATE.format(explain_md=explain_md, file_contents=file_contents)}"

    model = os.getenv("LLM_MODEL") or _PROVIDER_DEFAULTS[provider]
    log.info("  Calling %s / %s (prompt ~%d chars)...", provider, model, len(prompt))

    for attempt in range(retries + 1):
        try:
            raw = _call_llm(client, provider, prompt)
            log.info("  LLM responded (%d chars raw)", len(raw))
            raw = raw.replace("```json", "").replace("```", "").strip()
            tickets = json.loads(raw)
            if isinstance(tickets, list) and len(tickets) >= 5:
                return tickets
            log.warning("Provider returned fewer than 5 tickets (attempt %d) — got %d", attempt + 1, len(tickets) if isinstance(tickets, list) else 0)
        except (json.JSONDecodeError, Exception) as e:
            log.warning("Ticket generation failed (attempt %d): %s", attempt + 1, e)

        if attempt == retries:
            return []

    return []


if __name__ == "__main__":
    import argparse
    from dotenv import load_dotenv, find_dotenv
    from pipeline.fetcher import fetch_repo_files
    from pipeline.explainer import explain_repo
    load_dotenv(find_dotenv())

    parser = argparse.ArgumentParser(description="Generate tickets for a GitHub repo")
    parser.add_argument("owner")
    parser.add_argument("repo")
    parser.add_argument("--explain-output", default="explain_out.md")
    args = parser.parse_args()

    print(f"Fetching files from {args.owner}/{args.repo}...")
    files = fetch_repo_files(args.owner, args.repo)
    print(f"  {len(files)} files fetched")

    print("Running ExplainThisRepo...")
    explain_md = explain_repo(args.owner, args.repo, output_path=args.explain_output)
    print(f"  Explanation: {len(explain_md)} chars")

    provider = os.getenv("LLM_PROVIDER", "gemini")
    model = os.getenv("LLM_MODEL") or _PROVIDER_DEFAULTS.get(provider, "?")
    print(f"Generating tickets via {provider} / {model}...")
    tickets = generate_tickets(explain_md, files)
    print(f"  {len(tickets)} tickets generated\n")

    for i, t in enumerate(tickets, 1):
        print(f"[{i}] {t['title']}")
        print(f"     type={t['type']}  surface={t['surface']}  difficulty={t.get('difficulty', '?')}")
        print(f"     files: {[f['path'] for f in t.get('files', [])]}")
        print()
