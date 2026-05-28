# backlogged — MVP Scope

## MVP Definition

The MVP is the smallest version of backlogged that closes the core loop:

> A user signs up, opens the ticket list, picks a ticket, edits the relevant files in the browser, submits, and sees per-check pass/fail results. If every check passes, the ticket is marked complete for that user.

That is the whole product in v1. If a feature is not on the path between sign-up and a passing submission, it is not in the MVP. Everything else — profiles, social, payments, leaderboards, hints, AI review, multi-attempt analytics — comes later and is explicitly listed as out-of-scope below.

---

## MVP Ticket Type — Frontend Only

backlogged supports three ticket types end-to-end (see [file-routing.md](file-routing.md) for the shared layer and [frontend-execution.md](frontend-execution.md) / [backend-execution.md](backend-execution.md) for the execution details): frontend, backend, and full-stack. **The MVP ships frontend tickets only.**

### Why frontend-only

| Concern | Frontend (Sandpack) | Backend (Judge0) | Full-Stack |
|---|---|---|---|
| Execution infra | Runs in the user's browser. No server-side runtime. | Requires Judge0 — a 4-container app (server, worker, Postgres, Redis) on a paid Fly VM (~$5–10/mo). | Both. |
| Grading infra | Playwright headless on the API server. Already needed for any grading. | Judge0 client + private networking. | Both, in sequence. |
| Test format complexity | Scenario JSON with DOM checks. Simple to author, simple to validate. | stdin/stdout cases plus HTTP-route cases. Multiple shapes. | Same as backend, plus the mock-API contract must match what the backend actually returns. |
| Pipeline complexity | Gemini generates scenarios for files Sandpack can run. | Gemini must also generate runnable test cases per language. | Generates both halves with matching contracts. |
| Cost to launch | $0 (Vercel + Fly free + Supabase free). | Adds Fly paid VM. | Adds Fly paid VM. |

Frontend-only lets the MVP launch on free tiers, removes a multi-container deployment from the critical path, and limits the pipeline's grading-config surface area to one shape (scenarios) instead of three. Backend and full-stack are deferred to v2.

### Concrete consequence

For v1, the `tickets.type` column will only contain `'frontend'`. The DB schema still allows all three (per [file-routing.md](file-routing.md)) so v2 work doesn't need a migration. The ticket browser hides any non-frontend ticket if one slips through. The pipeline's Gemini prompt restricts itself to generating frontend tickets — this is a pipeline-side filter, not a schema constraint.

---

## In-Scope Features (ordered by build sequence)

This is the build order. Each step is functional before the next begins.

1. **Supabase project + schema migration**
   - Create the Supabase project (DB + Auth in the same project).
   - Apply the schema from [file-routing.md](file-routing.md): `tickets`, `ticket_files`, `scenarios`, `scenario_checks`, `submissions`.
   - Add `completed_tickets (user_id, ticket_id, completed_at)`.
   - `test_cases` table exists in the schema but stays empty in v1 (backend-only).

2. **Pipeline run locally to seed initial tickets**
   - Run `python run_pipeline.py` against a small curated list of Python, Java, and JavaScript repos.
   - Gemini prompt is constrained to frontend tickets only.
   - Manual review step in [BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md) is mandatory — only reviewed tickets are inserted into prod.
   - Target: 20 reviewed tickets across 4–6 repos before launch (see "Minimum Ticket Count" below).

3. **Next.js app skeleton on Vercel**
   - App Router. `/` is the marketing page. `/app/*` is the product, auth-gated.
   - Tailwind (or chosen styling layer — pick in `page-ticket-workspace.md`).
   - Environment variables wired: Supabase URL + anon key (client), service role key (server only), FastAPI base URL.

4. **Auth — Supabase**
   - Email/password and GitHub OAuth (one social provider is enough for v1).
   - Middleware on `/app/*` redirects unauthenticated users to `/login`.
   - FastAPI verifies the Supabase JWT on every protected endpoint.
   - Detail in `arch-auth.md`.

5. **Ticket browser — `/app/tickets`**
   - List view of all visible tickets.
   - Each card shows title, difficulty, repo source, completed-by-this-user indicator.
   - No filters in v1 beyond a single "Hide completed" toggle.

6. **Ticket workspace — `/app/tickets/[id]`**
   - Layout: ticket description panel + editor + Sandpack preview.
   - Editor: CodeMirror tabs per file, lock icon on read-only files.
   - Files loaded via `GET /api/tickets/:id/files` (per [file-routing.md](file-routing.md)).
   - Sandpack live preview always on.
   - Submit button.
   - Detail in `page-ticket-workspace.md`.

7. **Submission endpoint + grader**
   - `POST /api/tickets/:id/submit`.
   - Validates only editable files are present.
   - Runs scenarios via Playwright headless on the API server.
   - Writes a `submissions` row.
   - If all checks pass, upserts into `completed_tickets`.

8. **Results panel**
   - Per-scenario pass/fail with the check labels from `scenario_checks`.
   - On full pass: "Completed" badge appears on the ticket card next time the browser is loaded.

9. **Marketing page — `/`**
   - Static. One screen: what backlogged is, who it's for, "Get started" CTA to `/signup`.
   - Built last on purpose — until the loop works, there is nothing to market.

---

## Out of Scope for MVP

Explicitly *not* shipping in v1. Every item on this list has been considered and deferred:

| Feature | Why deferred |
|---|---|
| Backend tickets (Judge0) | Adds paid Fly infra and second test-case shape. Defer until frontend loop is validated. |
| Full-stack tickets | Same reasons as backend, plus mock-contract maintenance. |
| User profiles / avatars / settings page | Not on the core loop. Email and password are enough to log in. |
| Leaderboards | Social feature. Requires a notion of comparable progress (XP, streaks) that doesn't exist yet. |
| Streaks, XP, levels, badges | Gamification layer. Premature without usage data telling us what to reward. |
| Difficulty filter, language filter, type filter | One "Hide completed" toggle is enough for 20 tickets. Add filters when ticket count justifies it. |
| AI code review / hint system | Adds a Gemini cost path to the runtime app. Pipeline is the only AI surface in v1. |
| Payments / subscriptions | Nothing to charge for yet. |
| Teams, orgs, classrooms | Single-user product in v1. |
| Comments, discussions, ticket forum | Social. Out. |
| Submission history UI | The `submissions` table records every attempt, but v1 only surfaces the latest result and the completion flag. Per-attempt history is a v2 view. |
| Multi-attempt analytics, time-to-solve metrics | Same — data exists, no UI. |
| Email notifications | Nothing to notify about. |
| Mobile-responsive workspace | Editor + Sandpack preview on a phone is not a useful experience. Marketing page can be responsive; the workspace targets desktop only. |
| Custom-ticket authoring UI | All tickets come from the pipeline. Manual ticket creation is direct SQL for v1. |
| Admin web UI | Pipeline is a local CLI; review happens in the DB. Per [arch-overview.md](arch-overview.md). |
| Multiple OAuth providers beyond GitHub | One is enough. Add Google later if signup friction shows up. |

---

## Minimum Ticket Count to Launch

**Target: 20 reviewed frontend tickets across 4–6 distinct repos.**

Reasoning:

- The pipeline generates 5 tickets per repo, so 4 repos is the floor (20 tickets) and 6 is comfortable (30 tickets, expect ~⅓ to fail manual review → ~20 keepers).
- Below ~15, the browse experience is too thin — a returning user will see the same tickets every session.
- Above ~30 for launch, the manual review effort doesn't pay back. We don't know what's working yet.
- The 4–6 repo spread matters more than the ticket count. A single repo's tickets share too much context — users would learn one codebase, not "how to read codebases."
- Repos should span at least two of the target languages (Python, Java, JavaScript) so the variety is visible from the browser.

This count is a launch threshold, not a quality ceiling. The pipeline keeps running after launch; more tickets land continuously.

---

## Success Criteria

MVP is done when **all** of the following are true. Not "mostly true" — all of them.

1. **A new user can sign up and reach the ticket list in under 60 seconds** on a clean browser, with no developer assistance.
2. **At least 20 reviewed frontend tickets are live in the Supabase prod database** and visible in the ticket browser.
3. **The full loop works end-to-end on the deployed environment** (Vercel + Fly + Supabase), not just locally: sign-up → ticket list → workspace → edit → submit → results → completion flag persists across reloads.
4. **Sandpack renders the user's edited files in the preview pane** and reflects edits live, with read-only files locked.
5. **The grader returns deterministic, per-check pass/fail results** for at least one scenario per ticket, run server-side via Playwright headless. Same submission yields the same result every time.
6. **`completed_tickets` is populated correctly**: a row is inserted exactly once per (user, ticket) pair, on the first fully-passing submission.
7. **The pipeline successfully ingests at least one new repo end-to-end** during launch week (search → filter → fetch → ExplainThisRepo → Gemini → manual review → insert), proving the content engine works on a fresh repo and not just the launch set.
8. **No Judge0, no backend tickets, no full-stack tickets are reachable from the UI.** If the schema accidentally contains one, the browser hides it.

When all eight hold, MVP ships. Anything not on this list is post-MVP work.

---

## Open Questions

None currently. Revisit when sub-docs surface specifics that this scope doc didn't anticipate.
