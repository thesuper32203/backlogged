# Backlogged — Repo Ingestion Pipeline

This document describes how to build the pipeline that finds, filters, and processes real GitHub repos into challenges for the Backlogged platform.

---

## What This Pipeline Does

1. Searches GitHub for quality repos using the GitHub Search API
2. Filters them against a set of quality signals
3. Fetches the relevant files from each repo via the GitHub API
4. Runs ExplainThisRepo to generate a structured codebase explanation
5. Feeds that explanation into Gemini to generate realistic engineering tickets
6. Stores the codebase snapshot and tickets in the Backlogged Postgres database

This pipeline is an **admin/offline tool** — it runs when you want to add new challenges to the platform, not at runtime for users.

---

## Project Structure

```
backlogged-pipeline/
├── pipeline/
│   ├── __init__.py
│   ├── search.py          # GitHub repo search and quality filtering
│   ├── fetcher.py         # GitHub API file fetching
│   ├── explainer.py       # ExplainThisRepo subprocess wrapper
│   ├── ticket_gen.py      # Claude ticket generation
│   └── db.py              # Postgres insert logic
├── run_pipeline.py        # Entry point — runs the full pipeline
├── requirements.txt
└── .env
```

---

## Environment Variables

```
GITHUB_TOKEN=
GEMINI_API_KEY=
DATABASE_URL=postgresql://user:password@host:port/dbname
```

Get a free Gemini API key at aistudio.google.com.

---

## Step 1 — GitHub Repo Search (`pipeline/search.py`)

Use the GitHub Search API to find candidate repos.

**Query parameters to use:**
- `language:{language}` — target Python or JavaScript repos to start
- `stars:>500` — minimum credibility signal
- `forks:>50` — means people are actually building on it
- `sort: stars`, `order: desc`

**Quality filter checks — all must pass:**

| Check | Reason |
|---|---|
| `license` is MIT, Apache-2.0, BSD-2-Clause, or BSD-3-Clause | Legal — needed for commercial use |
| `archived: false` | Abandoned repos are not useful |
| `fork: false` | Forks are duplicates of upstream |
| `pushed_at` within the last 365 days | Means the repo is still alive |
| `stargazers_count >= 500` | Baseline quality signal |
| `forks_count >= 50` | Real usage signal |
| `has_issues: true` | Community engagement |
| `open_issues_count > 0` | Real users hitting real problems — maps to real tickets |
| `description` is not empty | Basic documentation signal |

**After fetching the file tree, also check:**

| Check | Reason |
|---|---|
| Has a `test` or `spec` directory | Tests = ability to validate submissions later |
| Has a README | Means the project is documented |
| Has a clear entrypoint (`main.py`, `app.py`, `index.js`, etc.) | Means there is a real starting point |
| File count between 10 and 300 | Too small = toy project, too large = impossible to scope a ticket |

---

## Step 2 — File Fetching (`pipeline/fetcher.py`)

Use the GitHub Contents API to fetch files. Do not clone the repo.

**Endpoints:**
- `GET /repos/{owner}/{repo}/git/trees/{branch}?recursive=1` — get the full file tree
- `GET /repos/{owner}/{repo}/contents/{path}` — get individual file content (base64 encoded)

**File filtering — only fetch files that matter:**
- Skip: `.git`, `node_modules`, `__pycache__`, `dist`, `build`, `*.lock`, `*.png`, `*.jpg`, `*.svg`, `*.ico`, `*.woff`, `*.ttf`
- Skip files over 100KB
- Skip binary files (check encoding field in API response)

**Output shape per file:**
```json
{
  "path": "src/auth.py",
  "content": "..."
}
```

---

## Step 3 — ExplainThisRepo (`pipeline/explainer.py`)

ExplainThisRepo is a CLI tool. Call it as a subprocess.

**Install:**
```bash
pip install explainthisrepo[gemini]
```

**Configure on first run:**
```bash
explainthisrepo init
# select Gemini, paste your API key
```

**Run in the pipeline:**
```python
import subprocess

def explain_repo(owner: str, repo: str, output_path: str) -> str:
    subprocess.run(
        ["explainthisrepo", f"{owner}/{repo}", "--detailed", "--output", output_path],
        check=True
    )
    with open(output_path, "r") as f:
        return f.read()
```

**Notes:**
- The `--detailed` flag gives architecture-level output, which is what you want for ticket generation
- Output goes to a `.md` file — read it and pass the contents to Gemini
- This makes GitHub API calls itself, so you do not need to pass files in — it fetches its own signals
- Run it once per repo and cache the result to avoid burning free tier rate limits

---

## Step 4 — Ticket Generation (`pipeline/ticket_gen.py`)

Feed the ExplainThisRepo output and the fetched files into Gemini to generate tickets.

**Model:** `gemini-2.0-flash`

**Install:**
```bash
pip install google-genai
```

**Usage:**
```python
from google import genai

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

def generate_tickets(explain_md: str, files: list[dict]) -> list[dict]:
    file_contents = "\n\n".join(f"### {f['path']}\n{f['content']}" for f in files)

    response = client.models.generate_content(
        model="gemini-2.0-flash",
        contents=build_ticket_prompt(explain_md, file_contents)
    )

    raw = response.text.replace("```json", "").replace("```", "").strip()
    return json.loads(raw)
```

**Prompt:**

```
System:
You are a senior engineer seeding a platform where junior developers practice
fixing real engineering tickets. You will be given a structured explanation of
a codebase and its files. Generate realistic tickets that a junior dev could
complete by modifying 1-3 files.

Each ticket must:
- Be based on something that could realistically appear in a real PR
- Have unambiguous acceptance criteria
- Be scoped tightly enough that the fix is achievable in under an hour
- Not require running the application or external services to verify

User:
Codebase explanation:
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
  - `kind: "stdio"` → `payload: { input, expected }`
  - `kind: "http"`  → `payload: { request: {method,path,headers,body}, expected_status, expected_body }`
  - `hidden: true` cases run on every submission but their expected output is
    never sent to the client. Hide AT LEAST ONE case per ticket.

[
  {
    "title": "...",
    "description": "...",
    "acceptance_criteria": "...",
    "files": [
      { "path": "src/auth.py", "editable": true },
      { "path": "src/models/user.py", "editable": false }
    ],
    "difficulty": "easy | medium | hard",
    "type": "bug | feature | refactor | edge_case",
    "surface": "frontend | backend | fullstack",
    "sandpack_template": "react | null",
    "backend_language":  "python | null",

    "scenarios": [
      {
        "name": "Button submits form correctly",
        "mock_api": { "status": 200, "body": { "success": true } },
        "setup":    [ { "selector": "#username", "value": "john_doe" } ],
        "action":   { "type": "click", "selector": "#submit-btn" },
        "checks": [
          { "selector": "#success-msg", "type": "visible", "label": "Success message shown" },
          { "selector": "#error-msg",   "type": "hidden",  "label": "Error message hidden"  }
        ]
      }
    ],

    "test_cases": [
      {
        "kind": "http",
        "hidden": false,
        "payload": {
          "request": { "method": "GET", "path": "/api/dashboard" },
          "expected_status": 200,
          "expected_body":   { "revenue": 42000, "users": 318 }
        }
      }
    ]
  }
]

Omit `scenarios` (or set it to []) when surface is "backend".
Omit `test_cases` (or set it to []) when surface is "frontend".
```

**Notes:**
- Strip markdown fences from the response before parsing JSON
- Validate that `relevant_files` paths actually exist in the fetched file list
- If Gemini returns fewer than 5 tickets or malformed JSON, retry once before skipping the repo
- `gemini-2.0-flash` is on the free tier — stay within the rate limit of 15 requests per minute

---

## Step 5 — Database Insert (`pipeline/db.py`)

### Schema (reference)

The pipeline inserts directly into the `tickets` table that the application reads from at runtime. There is no separate `challenges` table.

```sql
-- Sequence powers the human-readable slug (TICK-001, TICK-002, …).
CREATE SEQUENCE ticket_slug_seq START 1;

tickets (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                 TEXT UNIQUE NOT NULL
                       DEFAULT ('TICK-' || lpad(nextval('ticket_slug_seq')::text, 3, '0')),
  title                TEXT NOT NULL,
  description          TEXT,
  acceptance_criteria  TEXT NOT NULL,
  type                 TEXT NOT NULL CHECK (type IN ('bug', 'feature', 'refactor', 'edge_case')),
  surface              TEXT NOT NULL CHECK (surface IN ('frontend', 'backend', 'fullstack')),
  difficulty           TEXT CHECK (difficulty IN ('easy', 'medium', 'hard')),
  sandpack_template    TEXT,
  backend_language     TEXT,
  codebase             JSONB NOT NULL,
  explain_md           TEXT NOT NULL,
  license              TEXT NOT NULL,
  created_at           TIMESTAMPTZ DEFAULT now()
)
```

**`codebase` JSONB shape:**
```json
{
  "files": [
    { "path": "src/auth.py", "content": "..." }
  ]
}
```

Store only the `relevant_files` for each ticket in the codebase snapshot, not the entire repo. This keeps the editor load manageable for users. After inserting the ticket row, also insert one row per file into `ticket_files` with the `editable` flag — the application uses that table to know which files to expose and which to lock in the editor.

### Insert with validation assertions

Every ticket insert is wrapped in a single transaction. **Before any SQL runs**, three assertions guard against the runtime errors that would otherwise surface in the user's editor:

1. Every path in `ticket["files"]` must exist in `codebase.files` — otherwise the editor will fetch the file map and hit `undefined.content`.
2. At least one file must be `editable: true` — a ticket with zero editable files has nothing for the user to submit.
3. **(fullstack only)** Every `(status, body)` the backend can return must be mocked by at least one frontend scenario. If the contract drifts, a user can pass every backend test and still fail the frontend phase against a body the backend never produced.

```python
import json
import psycopg2
from psycopg2.extras import Json

class TicketValidationError(Exception):
    pass

def _assert_ticket_consistent(ticket: dict, codebase: dict) -> None:
    """Raise TicketValidationError if the ticket cannot be safely served to a user."""
    codebase_paths = {f["path"] for f in codebase["files"]}
    ticket_paths   = {f["path"] for f in ticket["files"]}

    # Risk 5 guard: ticket_files.path must be a subset of codebase.files.path.
    missing = ticket_paths - codebase_paths
    if missing:
        raise TicketValidationError(
            f"ticket references files not present in codebase snapshot: {sorted(missing)}"
        )

    # Blocker 3 guard: at least one editable file or the user has nothing to submit.
    if not any(f["editable"] for f in ticket["files"]):
        raise TicketValidationError("ticket has zero editable files")

    # Surface-specific guards from the Gemini contract.
    if ticket["surface"] in ("frontend", "fullstack") and not ticket.get("sandpack_template"):
        raise TicketValidationError(f"{ticket['surface']} ticket missing sandpack_template")
    if ticket["surface"] in ("backend", "fullstack") and not ticket.get("backend_language"):
        raise TicketValidationError(f"{ticket['surface']} ticket missing backend_language")

    # Grading payload must exist or the ticket is unrunnable.
    if ticket["surface"] in ("frontend", "fullstack") and not ticket.get("scenarios"):
        raise TicketValidationError(f"{ticket['surface']} ticket missing scenarios")
    if ticket["surface"] in ("backend",  "fullstack") and not ticket.get("test_cases"):
        raise TicketValidationError(f"{ticket['surface']} ticket missing test_cases")

    # Per-scenario shape: every check needs a label and a supported type.
    SUPPORTED_CHECK_TYPES = {"visible", "hidden", "contains", "empty-or-hidden", "value", "count"}
    for sc in ticket.get("scenarios", []):
        if not sc.get("checks"):
            raise TicketValidationError(f"scenario {sc.get('name')!r} has no checks")
        for ck in sc["checks"]:
            if ck.get("type") not in SUPPORTED_CHECK_TYPES:
                raise TicketValidationError(f"unsupported check type: {ck.get('type')!r}")
            if not ck.get("label"):
                raise TicketValidationError(f"check on {ck.get('selector')!r} missing label")

def _normalize_body(body) -> str:
    """Canonical JSON form so {a:1,b:2} == {b:2,a:1} during comparison."""
    return json.dumps(body or {}, sort_keys=True, separators=(",", ":"))

def _assert_fullstack_contract(ticket: dict) -> None:
    """Risk 8 guard. For fullstack tickets only: every (status, body) the backend
    can return must be mocked by at least one frontend scenario. Otherwise the
    user can pass all backend tests and still fail the frontend phase against a
    body the backend never produced.
    """
    if ticket["surface"] != "fullstack":
        return

    test_cases = ticket.get("test_cases", [])
    scenarios  = ticket.get("scenarios",  [])

    if not test_cases or not scenarios:
        raise TicketValidationError(
            "fullstack ticket missing test_cases or scenarios — both required"
        )

    # The set of (status, body) responses the user's backend is expected to produce.
    backend_contracts = {
        (tc["payload"]["expected_status"], _normalize_body(tc["payload"].get("expected_body")))
        for tc in test_cases
        if tc["kind"] == "http"
    }

    # The set of (status, body) responses the frontend will see via its mock fetch.
    frontend_mocks = {
        (sc["mock_api"]["status"], _normalize_body(sc["mock_api"].get("body")))
        for sc in scenarios
    }

    uncovered = backend_contracts - frontend_mocks
    if uncovered:
        raise TicketValidationError(
            f"fullstack contract violation — backend returns {sorted(uncovered)} "
            f"but no frontend scenario mocks it"
        )

    # Soft warning: scenarios that mock a body the backend never produces.
    # Not fatal — Gemini sometimes adds edge-case scenarios (e.g. timeout shapes)
    # that don't map 1:1 to a backend test case. Log so it can be reviewed.
    orphaned = frontend_mocks - backend_contracts
    if orphaned:
        import logging
        logging.getLogger(__name__).warning(
            "fullstack ticket has frontend mocks with no matching backend test: %s",
            sorted(orphaned),
        )

def insert_challenge(conn, repo: dict, ticket: dict, relevant_files: list[dict], explain_md: str) -> str:
    codebase = {"files": relevant_files}
    _assert_ticket_consistent(ticket, codebase)
    _assert_fullstack_contract(ticket)

    with conn:  # transaction — rolls back on any exception below
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO tickets (
                    title, description, acceptance_criteria,
                    type, surface, difficulty,
                    sandpack_template, backend_language,
                    codebase, explain_md, license
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id, slug;
                """,
                (
                    ticket["title"],
                    ticket.get("description"),
                    ticket["acceptance_criteria"],
                    ticket["type"],
                    ticket["surface"],
                    ticket.get("difficulty"),
                    ticket.get("sandpack_template"),
                    ticket.get("backend_language"),
                    Json(codebase),
                    explain_md,
                    repo["license"]["spdx_id"],
                ),
            )
            ticket_id, slug = cur.fetchone()

            cur.executemany(
                "INSERT INTO ticket_files (ticket_id, file_path, editable) VALUES (%s, %s, %s);",
                [(ticket_id, f["path"], f["editable"]) for f in ticket["files"]],
            )

            # test_cases — backend grading payload (backend + fullstack)
            for i, tc in enumerate(ticket.get("test_cases", []) or []):
                cur.execute(
                    """
                    INSERT INTO test_cases (ticket_id, kind, payload, hidden, sort_order)
                    VALUES (%s, %s, %s, %s, %s);
                    """,
                    (ticket_id, tc["kind"], Json(tc["payload"]), tc.get("hidden", False), i),
                )

            # scenarios + scenario_checks — frontend grading payload (frontend + fullstack)
            for i, sc in enumerate(ticket.get("scenarios", []) or []):
                cur.execute(
                    """
                    INSERT INTO scenarios (ticket_id, name, mock_api, setup, action, sort_order)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    RETURNING id;
                    """,
                    (
                        ticket_id,
                        sc["name"],
                        Json(sc["mock_api"]),
                        Json(sc.get("setup")  or []),
                        Json(sc.get("action") or {}),
                        i,
                    ),
                )
                scenario_id = cur.fetchone()[0]

                cur.executemany(
                    """
                    INSERT INTO scenario_checks
                        (scenario_id, selector, check_type, check_text, label, sort_order)
                    VALUES (%s, %s, %s, %s, %s, %s);
                    """,
                    [
                        (
                            scenario_id,
                            ck.get("selector"),
                            ck["type"],
                            ck.get("text"),
                            ck["label"],
                            j,
                        )
                        for j, ck in enumerate(sc["checks"])
                    ],
                )

    return slug
```

Callers in `run_pipeline.py` wrap this in a `try / except TicketValidationError` and log + skip the ticket. The repo loop continues — one bad ticket does not abort the batch.

---

## Entry Point (`run_pipeline.py`)

Full flow:

```python
repos = search_quality_repos(language="python")

for repo in repos:
    if not passes_quality_filter(repo):
        continue

    files = fetch_repo_files(repo["owner"]["login"], repo["name"])

    if not has_good_structure(files):
        continue

    explain_md = explain_repo(repo["owner"]["login"], repo["name"], output_path="explain_out.md")

    tickets = generate_tickets(explain_md, files)

    for ticket in tickets:
        wanted_paths  = {f["path"] for f in ticket["files"]}
        relevant_files = [f for f in files if f["path"] in wanted_paths]

        try:
            slug = insert_challenge(conn, repo, ticket, relevant_files, explain_md)
        except TicketValidationError as e:
            log.warning("skipping ticket from %s: %s", repo["full_name"], e)
            continue

        log.info("inserted %s (%s / %s)", slug, ticket["type"], ticket["surface"])
        # insert_challenge writes, in one transaction:
        #   - tickets          (type, surface, sandpack_template, backend_language, codebase, ...)
        #   - ticket_files     (one row per ticket["files"] entry, carrying its `editable` flag)
        #   - test_cases       (backend grading payload — backend + fullstack only)
        #   - scenarios        (frontend grading payload — frontend + fullstack only)
        #   - scenario_checks  (DOM assertions, one row per check inside each scenario)

    print(f"Ingested {repo['full_name']} — {len(tickets)} tickets added")
```

---

## Good Repo Categories to Target First

Start with these — they are well-scoped, real, and navigable by a junior dev:

- CLI tools
- REST API backends (Flask, FastAPI, Express)
- Developer libraries and SDKs
- Open source SaaS backends

**Avoid:**
- Machine learning repos (data-dependent, cannot run in browser)
- Mobile apps (platform-specific, cannot verify)
- Infrastructure/config-heavy repos (no real logic to fix)
- Monorepos (too large, too complex to scope a ticket)

---

## Manual Review Step

Automated filters narrow the candidate list. You still need to manually check each ingested challenge and ask:

- Can a junior dev understand this file without domain expertise?
- Is the ticket genuinely scoped to 1-3 files?
- Does the code look like something a real team wrote?

Do not skip this step. The quality of your challenges is the core product.

---

## Dependencies

```
google-genai
requests
psycopg2-binary
python-dotenv
explainthisrepo[gemini]
```
