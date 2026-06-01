# backlogged — MVP Scope

## MVP Definition

The MVP is the smallest version of backlogged that closes the core loop:

> A user signs up, opens the challenge list, picks a challenge, edits the maintainer-
> touched source files in the browser, runs the real test suite via the grader, submits,
> and sees per-proof-test pass/fail. On a pass, the maintainer's reference diff is
> revealed and the challenge counts as completed for that user.

That is the whole product in v1. If a feature is not on the path between sign-up and a
passing submission, it is not in the MVP.

---

## One Challenge Type — Mined Bugfixes

Every challenge is a real `fix:` commit mined from a permissive JS/TS repo and proven
RED→GREEN in Docker (see [BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md)). There is a
**single execution model** — the grader runs the repo's real test suite against the
user's edit. No frontend/backend/fullstack split, no Sandpack, no Judge0.

This keeps the surface small: one grading path, one editor, one results shape. The cost
is that the pipeline only yields challenges from repos it can auto-profile and prove in
Docker — that filtering is the content quality bar.

---

## In-Scope Features (ordered by build sequence)

1. **Supabase project + schema migration**
   - Apply `migrations/20260530_replace_tickets_with_challenges.sql`:
     `repos`, `challenges`, `challenge_solutions`, `submissions`.
   - Apply `migrations/20260601_repoint_fks_to_better_auth.sql` (user FKs → Better Auth).
   - Completion is derived from `submissions.outcome = 'passed'` — no completion table.

2. **Pipeline run to seed initial challenges**
   - `npm run auto [K] [N] [minStars]` — discover → auto-profile → mine → RED→GREEN
     validate. Writes `packages/validator/out/challenge-*.json`.
   - `npm run publish` — upsert verified challenges into Supabase (service role).
   - Manual review (see [BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md)) before flipping
     `challenges.status` to `published`.

3. **Next.js app skeleton on Vercel**
   - App Router. `/` marketing, `/app/*` (and `/challenges`) auth-gated product.
   - Env wired: Supabase URL + anon key (client), service-role key (server only),
     `NEXT_PUBLIC_GRADER_URL`.

4. **Auth — Better Auth**
   - Email/password (+ one OAuth provider is enough for v1).
   - Middleware gates the product routes; the grader verifies the session bearer token.
   - Detail in [arch-auth.md](arch-auth.md).

5. **Challenge browser — `/challenges`**
   - List of published challenges. Each card shows title, difficulty, repo source, and a
     completed-by-this-user indicator (derived from a passing `submissions` row).

6. **Challenge workspace — `/challenges/[id]`** (also reachable via `/app/...`)
   - Layout: issue/description panel + CodeMirror editor + results panel.
   - Visible files seeded from the broken snapshot via the grader.
   - **Run** (iterate, records nothing) and **Submit** buttons.
   - Detail in [page-ticket-workspace.md](page-ticket-workspace.md).

7. **Run/Submit against the grader**
   - `POST {GRADER_URL}/api/challenges/:id/run` and `/submit`.
   - Submit writes a `submissions` row; on a pass the grader returns `reference_diff`.

8. **Results panel**
   - Per-proof-test pass/fail, plus any new failures the edit introduced.
   - On a pass: reveal the maintainer reference diff and mark the challenge complete.

9. **Marketing page — `/`**
   - Static. Built last; until the loop works there is nothing to market.

---

## Out of Scope for MVP

| Feature | Why deferred |
|---|---|
| Real GitHub issue titles/bodies | v1 uses the commit subject as `issue_title`. Phase 1.5 backfills via the GitHub API. |
| Multi-language challenges (Python, Go, etc.) | Pipeline mines JS/TS only; the grader's runners are jest/mocha/vitest. |
| Backported / AI-authored proof tests | `test_files.kind` allows `'backported'`/`'ai'`, but v1 only ships `'from-pr'` tests. |
| User profiles / avatars / settings | Not on the core loop. |
| Leaderboards, streaks, XP, badges | Gamification; premature without usage data. |
| Difficulty / language / repo filters | A single "Hide completed" toggle is enough at launch. |
| Hints / AI code review | The runtime app has no LLM surface. |
| Payments, teams, orgs, classrooms | Single-user product in v1. |
| Submission history UI | `submissions` records every attempt; v1 surfaces only the latest result + completion. |
| Mobile workspace | Editor + results on a phone isn't useful. Marketing/browse can be responsive; workspace is desktop-only. |
| Custom challenge authoring UI | All challenges come from the pipeline. |
| Admin web UI | The pipeline is a CLI; review happens in the DB. |

---

## Minimum Challenge Count to Launch

**Target: ~20 published challenges across 4–6 distinct repos.**

- The validator yields only verified candidates, so plan to run `npm run auto` across
  more repos than you need and keep the passes that survive manual review.
- A 4–6 repo spread matters more than raw count — users should learn "how to read
  codebases," not one repo's quirks.
- Repos should span both JavaScript and TypeScript so the variety is visible.

This is a launch threshold, not a ceiling — the pipeline keeps running after launch.

---

## Success Criteria

MVP is done when **all** of the following hold:

1. A new user can sign up and reach the challenge list in under 60 seconds.
2. At least ~20 `published` challenges are live in Supabase and visible in the browser.
3. The full loop works end-to-end on the deployed environment (Vercel app + Docker-host
   grader + Supabase): sign-up → list → workspace → edit → run → submit → results →
   completion persists across reloads.
4. The editor seeds visible files from the broken snapshot and the user can edit them.
5. The grader returns **deterministic** per-proof-test pass/fail by running the repo's
   real test suite in Docker. Same submission → same result.
6. Completion is derived correctly from a passing `submissions` row, and the reference
   diff is revealed on a pass.
7. The pipeline ingests at least one fresh repo end-to-end during launch week
   (discover → profile → mine → RED→GREEN → publish).
8. No retired-pipeline surface (Sandpack grading, Judge0, Gemini) is reachable.

---

## Open Questions

None currently. Revisit if implementation surfaces specifics this doc didn't anticipate.
