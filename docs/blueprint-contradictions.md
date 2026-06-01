# Blueprint Cross-Reference Report — Contradictions & Risks

> **HISTORICAL — superseded by the IssueCode migration (2026-05-30).** This report
> analyzed the retired **synthetic-ticket** pipeline and its `tickets` / `ticket_files` /
> `scenarios` / `scenario_checks` / `test_cases` / `completed_tickets` schema. None of
> those tables or risks exist anymore: the platform now mines real `fix:` commits and
> proves them RED→GREEN in Docker. The current schema lives in
> [file-routing.md](file-routing.md); the current pipeline in
> [BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md); the grader in
> [backend-execution.md](backend-execution.md). The contents below are retained only as a
> design-history record — do not treat any schema, column, or risk here as current.
>
> Note: blockers/risks that *were* relevant carried over conceptually — e.g. the
> reference-diff-must-stay-server-side concern is now enforced by
> `challenge_solutions` having no RLS read policy, and the user-id FK concern is resolved
> by repointing to Better Auth `public."user"(id)` (TEXT). See
> `migrations/20260601_repoint_fks_to_better_auth.sql`.

Scope (historical): ticket schema → creation → storage → file routing, across `file-routing.md`, `BACKLOGGED_PIPELINE.md`, `frontend-execution.md`, `backend-execution.md`, `mvp-scope.md`, `page-ticket-workspace.md`, `arch-overview.md`, `arch-auth.md`, `rules.md`, `ticket template.md`.

---

## ✅ BLOCKER 1 — RESOLVED (2026-05-28): all `ticket_id` and `user_id` columns promoted to `UUID` with `ON DELETE CASCADE` in file-routing.md.

## ~~BLOCKER 1~~ (history) — Foreign-key type mismatch (will not compile)

`tickets.id` is `UUID`. Every child table declares `ticket_id TEXT REFERENCES tickets(id)`.

Locations: `file-routing.md` lines 269, 287, 295, 304, 316, 327, 338.

Postgres will reject `TEXT REFERENCES (uuid)` outright. **All `ticket_id` columns must be `UUID`** (or change `tickets.id` to `TEXT`). Same applies to `submissions.user_id` and `completed_tickets.user_id` once auth is wired — see Risk 6.

## ✅ BLOCKER 2 — RESOLVED (2026-05-28): split into two orthogonal columns. `type` = work kind (bug | feature | refactor | edge_case), `surface` = execution routing (frontend | backend | fullstack). Gemini prompt rewritten to emit both, plus `sandpack_template` and `backend_language`. Routing code now switches on `ticket.surface`.

## ~~BLOCKER 2~~ (history) — Gemini emits the wrong `type` values

`tickets.type` CHECK constraint: `'frontend' | 'backend' | 'fullstack'` (file-routing.md:274, BACKLOGGED_PIPELINE.md:228).

Gemini prompt (BACKLOGGED_PIPELINE.md:204): `"type": "bug | feature | refactor"`.

These vocabularies do not overlap. **Every insert will fail the CHECK constraint.** Fix: rewrite the prompt to classify by execution surface (frontend/backend/fullstack) and have it also detect Sandpack template + backend language so `sandpack_template` and `backend_language` columns can be populated. Right now nothing populates those.

## ✅ BLOCKER 3 — RESOLVED (2026-05-28): Gemini prompt now returns `files: [{path, editable}]` instead of a flat `relevant_files` array. Pipeline validates ≥1 editable file and that every path exists in the fetched repo before inserting.

## ~~BLOCKER 3~~ (history) — Gemini never decides `editable`

Gemini returns `relevant_files: ["src/auth.py"]` — flat list with no editable flag. But `ticket_files` requires `editable BOOLEAN NOT NULL`, and the editor/grader behavior depends on it (`file-routing.md` §File Routing, §Submission Flow).

Pipeline pseudo-code (`BACKLOGGED_PIPELINE.md:273`) inserts files but never sets the flag. **Either** make Gemini emit `{path, editable}` objects with explicit reasoning, **or** add a deterministic post-step (e.g., the file the ticket "fixes" = editable, the rest = read-only). Without this the lock-vs-edit UX in `page-ticket-workspace.md` has no data source.

## ✅ RISK 4 — RESOLVED (2026-05-28): `tickets.slug TEXT UNIQUE NOT NULL` added, defaulted from `ticket_slug_seq` sequence (TICK-001, TICK-002, …). UUID stays as PK and FK target. Public routes (`/app/tickets/[slug]`, `/api/tickets/:slug/...`) use slug; server resolves slug → UUID once at request entry.

## ~~RISK 4~~ (history) — `ticketId` example uses `TICK-107`, schema is UUID

`file-routing.md:81` and `backend-execution.md:195` show `"ticketId": "TICK-107"` / `"TICK-201"`. The DB stores a UUID. Either add a `slug TEXT UNIQUE` column for human-friendly IDs (used in URLs / workspace page) or drop the TICK- examples. Today the API contract is ambiguous about which is sent over the wire.

## ✅ RISK 5 — RESOLVED (2026-05-28): `db.py::_assert_ticket_consistent` runs before any SQL. Asserts every `ticket_files.path ⊆ codebase.files.path`, ≥1 editable file, and surface-required fields (`sandpack_template`, `backend_language`). Whole insert is one transaction — fails atomically. `run_pipeline.py` catches `TicketValidationError`, logs, and skips the ticket so one bad row never aborts the batch.

## ~~RISK 5~~ (history) — `codebase` JSONB vs `ticket_files` duplication

`codebase` JSONB stores `{files:[{path,content}]}`. `ticket_files` stores per-row `(ticket_id, file_path, editable)`. The join query at `file-routing.md:142` works, but **there is no constraint that `ticket_files.file_path` exists inside `codebase.files`**. The pipeline must validate this on insert or the editor will hit `undefined.content`. Worth adding a Python-side assertion in `db.py` before the transaction commits.

## ✅ RISK 6 — RESOLVED (2026-05-28): `user_id` is now `UUID REFERENCES auth.users(id) ON DELETE CASCADE`.

## ~~RISK 6~~ (history) — `user_id TEXT` vs Supabase Auth UUID

`arch-auth.md` chose Supabase Auth (memory 1129) which issues UUID user IDs. `submissions.user_id` and `completed_tickets.user_id` are `TEXT` with no FK. Promote to `UUID REFERENCES auth.users(id) ON DELETE CASCADE` to match the auth boundary.

## ✅ RISK 7 — RESOLVED (2026-05-28): `test_cases` widened to `(kind TEXT CHECK IN ('stdio','http'), payload JSONB)` with a per-kind shape CHECK constraint enforced by Postgres. `runBackendTicket` dispatches by `kind`. Full-stack orchestration walkthrough added to `backend-execution.md` showing the two tables (`test_cases` + `scenarios`) running in sequence under one submission. Adding new kinds later (grpc, cli) = one CHECK branch + one dispatch arm, zero migration.

## ~~RISK 7~~ (history) — Backend test cases shape doesn't match the schema

`test_cases` table has columns `input, expected` (text). But `backend-execution.md:100` shows API-endpoint tests as `{request:{method,path,headers,body}, expectedStatus, expectedBody}` — a totally different shape that cannot fit into `input/expected TEXT`. Either widen `test_cases` to JSONB payload + kind discriminator, or split into `test_cases_stdio` and `test_cases_http`. (Deferred to v2 but the schema is being seeded now — fix before pipeline writes rows you'll have to migrate.)

## ✅ RISK 8 — RESOLVED (2026-05-28): `db.py::_assert_fullstack_contract` runs alongside `_assert_ticket_consistent` before SQL. For fullstack tickets only: builds the set of `(status, body)` pairs the backend produces from `test_cases` and the set the frontend mocks from `scenarios`, normalizes JSON bodies to a canonical form (`sort_keys`), and raises `TicketValidationError` if any backend response is uncovered. Orphaned frontend mocks log a warning (not fatal — Gemini sometimes adds edge-case scenarios). Same skip-and-log pattern in `run_pipeline.py` so the batch survives.

## ~~RISK 8~~ (history) — Frontend scenario `mockApi` body must match backend `expectedBody`

`backend-execution.md:261` calls this out but there's no schema-level constraint or pipeline check. Add a pipeline assertion when generating full-stack tickets so drift fails loudly at ingestion, not at user submission time.

## ✅ RISK 9 — RESOLVED for MVP (2026-05-28, Option A): Gemini prompt now instructs the model to weigh three axes (technical complexity, domain knowledge, requirement ambiguity) when choosing the single `easy | medium | hard` label, with explicit rules ("maxing any axis = hard", "low on all three = easy"). Schema unchanged. **Deferred Option B (v2):** add `complexity_score`, `domain_score`, `ambiguity_score SMALLINT` columns via additive migration; expose multi-axis filtering in catalog UI; keep `difficulty` as derived/legacy label for back-compat.

## ~~RISK 9~~ (history) — `difficulty` vocab vs `rules.md`

Schema: `'easy' | 'medium' | 'hard'`. `rules.md:33` says difficulty spans "technical complexity, domain knowledge, ambiguity." Three orthogonal dimensions squashed into one enum will be lossy but is acceptable for MVP. Flag for v2.

## ✅ RISK 10 — RESOLVED (2026-05-28): `ticket template.md` deleted. Tickets are generated by the Gemini pipeline against a schema-driven JSON contract (see `BACKLOGGED_PIPELINE.md` §Step 4), not authored from a markdown template. No human-authoring workflow in MVP.

## ~~RISK 10~~ (history) — `ticket template.md` is unaligned

The human template fields (Title, Type, Difficulty, Author, Problem, Expected Outcome, Why It's Needed) do not map to the DB columns (`title, description, acceptance_criteria, type, difficulty, …`). If this template is for manual ticket authoring, add a mapping note; if it's dead, delete it. Currently it implies a field set that doesn't exist anywhere else.

---

## ✅ RISK 11 — RESOLVED (2026-05-28): Gemini prompt extended to emit `scenarios` (frontend + fullstack) and `test_cases` (backend + fullstack) with the required runtime shapes. `_assert_ticket_consistent` now requires a runnable grading payload for every surface, validates that every check uses a supported type and has a label, and rejects empty scenarios. `insert_challenge` extends the same transaction to write `test_cases`, `scenarios`, and `scenario_checks` rows. Pipeline now produces fully runnable tickets — the frontend grader has scenarios to execute, the backend grader has test cases to dispatch.

## Recommended fix order before "one-shot" build

1. Fix the UUID/TEXT foreign keys (Blocker 1) — 5 min schema edit.
2. Rewrite the Gemini prompt to emit `type ∈ {frontend, backend, fullstack}`, per-file `editable`, `sandpack_template`, `backend_language`. Add JSON-schema validation on the response (Blockers 2 + 3).
3. Add `slug` column or strip TICK- examples (Risk 4).
4. Promote `user_id` columns to `UUID REFERENCES auth.users(id)` (Risk 6).
5. Widen `test_cases` to JSONB payload + `kind` discriminator now to avoid v2 migration (Risk 7).
6. Add pipeline-side assertions: `ticket_files.path ⊆ codebase.files.path`, and for full-stack, `scenario.mockApi.body == backend.testCase.expectedBody` (Risks 5 + 8).
7. Resolve `ticket template.md` (Risk 10).
