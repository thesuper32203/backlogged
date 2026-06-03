# backlogged — Claude Code Instructions

## Project Overview
backlogged is a web app where junior developers practice fixing mock engineering issues in small slices. Challenges are hand-crafted (or seeded via migration) and graded by running the user's code through a self-hosted Piston execution server.

Tech stack: Next.js 16 (App Router) + React 19 + CodeMirror frontend; Supabase (PostgreSQL + Better Auth). Auth is **Better Auth** (`better-auth` 1.6.13), NOT Supabase Auth — tables are `user`/`session`/`account`/`verification` in `public`; authz is app-layer (service-role admin client), not RLS/`auth.uid()`.

Grading: `/api/run` proxies code to a self-hosted Piston instance (`PISTON_URL`). The public `emkc.org` Piston API is whitelist-only (401) — always use the self-hosted instance. `/api/reviews/submit` runs the submission and records it; `/api/reviews/reset` resets review state for testing.

Data model: `challenges` → `challenge_solutions` (reference diff, service-role only) and `submissions` (per attempt; `outcome ∈ passed/failed/error`). Challenges also have a `domains` join table (`challenge_domains`) for categorization. There is no `repos` table, no Docker grader, no `packages/` toolchain, no FastAPI/Judge0/Playwright/Sandpack/Gemini anymore.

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

## Challenge Generation — Agent
When the user asks to generate/create a challenge (e.g. "generate a fintech easy challenge", "make a hard logistics challenge"): edit the `REQUEST` block at the top of `.claude/workflows/generate-challenge.js` (`domain`, `difficulty`, optional `language`), then run that Workflow via `scriptPath`. (The Workflow `args` global does NOT propagate to background scriptPath runs, so the REQUEST block — not `args` — is the parameter source.) It is a 3-phase agent: resolve the domain UUID live → generate domain-grounded JSON per `CHALLENGE_SPEC.md` + `prompts/generate-<difficulty>.md` → insert into Supabase as `status='draft'` (challenges + challenge_solutions + challenge_domains). The user reviews drafts in the admin portal and publishes.
- `CHALLENGE_SPEC.md` (root) is the binding ruleset — keep it in sync with `frontend/lib/challenge-schema.ts`, `frontend/lib/personas.ts`, and the Piston grader (`frontend/lib/piston.ts`).
- Never invent personas (fixed list) or produce LeetCode-style puzzles (challenges must be domain-grounded).

## Key Rules
- No comments unless the WHY is non-obvious
- No new abstractions beyond what the task requires
- Performance first
