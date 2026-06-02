# backlogged — Claude Code Instructions

## Project Overview
backlogged is a web app where junior developers practice fixing real engineering issues in small slices. Each challenge is a real `fix:` commit mined from a permissive open-source JS/TS repo, mechanically proven RED→GREEN in Docker — so every challenge ships with a machine-verified maintainer fix.

Tech stack: Next.js 16 (App Router) + React 19 + CodeMirror frontend; Supabase (PostgreSQL + Auth); GitHub API for repo discovery. The `packages/` toolchain (vendored from the `issuecode-pipeline` repo, Node ≥22.6, no LLM) is:
- `packages/validator` — mines bugfix commits and proves RED→GREEN in Docker, emitting `out/challenge-*.json`.
- `packages/publisher` — `npm run publish` upserts verified challenges into Supabase (`repos`/`challenges`/`challenge_solutions`) with the service-role key.
- `packages/grader` — `npm run grader` (Hono HTTP service) builds one Docker image per `(repo, lockfile-hash)`, overlays the user's edited files, runs the repo's real test suite, returns per-`proof_test` pass/fail, and reveals the reference diff on a pass. Runs on a Docker-capable host (not Vercel); the frontend reaches it via `NEXT_PUBLIC_GRADER_URL`.

Data model: `repos` → `challenges` (1-to-many) → `challenge_solutions` (reference diff, service-role only) and `submissions` (per user attempt). There is no FastAPI/Judge0/Playwright/Sandpack-grading/Gemini/ExplainThisRepo anymore — those belonged to the retired synthetic-ticket pipeline.

## Git Workflow — Mandatory
`main` is the canonical default/integration branch (GitHub default). Branch off `main`; merge back into `main`.
1. Create a branch before touching any code: `git checkout -b <type>/<description>`
2. Commit all changes on the branch, then stop and notify the user to test
3. Only push to `main` after the user explicitly approves
4. Never commit directly to `main`

## Clarification Before Acting — Mandatory
Before starting any task, ask targeted questions to eliminate ambiguity:
- Scope: which files, components, or flows?
- Behavior: expected outcome, edge cases, error states?
- Data: state, API calls, or DB tables involved?
Only ask what is genuinely unclear. Do not start implementation until answered.

## App Log — Always Maintain
After every code change, append to `app_log/progress.md`:
```
## YYYY-MM-DD — <short title>
- Files changed: <list>
- What changed and why
```
When an error is resolved, append to `app_log/error_resolved.md`:
```
## <Error title>
**Error:** <message> | **Cause:** <root cause> | **Fix:** <what was done> | **Files:** <list>
```
Before fixing any error, first check `app_log/error_resolved.md` for a prior occurrence.

## Graphify + Obsidian — Mandatory Every Session

Vault path: `C:\Users\Thesu\OneDrive\Documents\Obsidian Vaults\backlogged Memory`

### Session Start (before touching any code)
1. Read the 2 most recent files in vault `logs/`
2. Query `graphify-out/graph.json` or vault `graphify/backlogged/` notes for files you're about to touch
3. Only then open raw code files

### 3-Layer Query Rule — No Exceptions
1. `graphify-out/graph.json` or `graphify/backlogged/` notes — structure and connections
2. Vault `logs/` — decisions, progress, context
3. Raw code files — only when editing or when layers 1–2 are insufficient

### Session End (before stopping)
1. Run `graphify update .` in the project root (or invoke `/graphify` skill for a full rebuild)
2. Create a session log: vault `logs/YYYY-MM-DD-description.md` (YAML frontmatter + wikilinks)
3. Commit + push if changes were made

Do NOT manually edit files inside `graphify-out/`. Do NOT end a session without running `graphify --update` and writing the log.

## Key Rules
- No comments unless the WHY is non-obvious
- No new abstractions beyond what the task requires
- Performance first
