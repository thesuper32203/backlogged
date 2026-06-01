# backlogged — Architecture Overview

## What backlogged Is

backlogged is a web app where junior developers practice fixing **real** engineering
issues in small slices. Each challenge is a real `fix:` commit mined from a permissive
open-source JS/TS repo and mechanically proven RED→GREEN in Docker — so every challenge
ships with a machine-verified maintainer fix. A user picks a challenge, lands in a
workspace with only the maintainer-touched source files loaded at their broken state,
edits them in the browser, and submits. A Docker grader runs the repo's **real test
suite** against the edit and returns per-test pass/fail; on a pass it reveals the
reference diff.

The audience is engineers who can write code but haven't yet worked inside a real
codebase with PRs, scoped fixes, and existing conventions. backlogged gives them the
shape of real work without cloning, configuring, and running a project locally.

---

## High-Level Component Map

```
                          ┌──────────────────────┐
                          │   Marketing / Landing │
                          └──────────┬───────────┘
                                     │ sign up / log in (Better Auth)
                                     ▼
              ┌────────────────────────────────────────────────┐
              │                 backlogged App                 │
              │             (Next.js 16 · React 19)            │
              │   ┌──────────────────┐   ┌──────────────────┐  │
              │   │ Challenge Browser│──▶│ Challenge Workspace│  │
              │   │  (list + filter) │   │ (CodeMirror editor)│  │
              │   └──────────────────┘   └────────┬─────────┘  │
              └──────────────────────────────────┬┘            │
                                                 │ run / submit │
                                                 ▼              │
                                     ┌───────────────────────┐  │
                                     │   Grader service      │◀─┘ read visible file
                                     │  (Hono on Docker host)│
                                     │  builds image, runs    │
                                     │  real test suite RED→  │
                                     │  GREEN, reveals diff   │
                                     └───────────┬────────────┘
                                                 │ service role
                                                 ▼
                                     ┌──────────────────────┐
                                     │   Supabase Postgres   │
                                     │  repos · challenges · │
                                     │  challenge_solutions ·│
                                     │  submissions · profiles│
                                     └──────────┬───────────┘
                                                ▲ service-role upsert (offline)
              ╔═════════════════════════════════╧══════════════════════╗
              ║   IssueCode pipeline (offline, no LLM, Docker)          ║
              ║   discover → auto-profile → mine fix: commits           ║
              ║   → RED→GREEN validate → publish                        ║
              ╚═════════════════════════════════════════════════════════╝
```

There are two runtime paths. The user-facing app + grader is a request/response system;
the pipeline is an offline batch job. They share only Supabase — the pipeline writes
`repos`/`challenges`/`challenge_solutions`, the app reads them and writes `submissions`.

---

## The Two Runtime Paths

### 1. User-facing app + grader (online)

A user logs in, opens a challenge, edits the visible files, and clicks Run or Submit.
The **grader** (a Hono HTTP service on a Docker-capable host) builds/caches a Docker
image per `(repo, lockfile-hash)`, overlays the user's edited files plus the fixed test
files onto the broken snapshot, runs the repo's real test suite once, and compares the
proof-test titles. No Gemini, no GitHub API on the hot path beyond the cached repo
clone. On a passing submission it reveals the `reference_diff`.

### 2. IssueCode pipeline (offline, admin-only)

A Node toolchain (`packages/`, Node ≥ 22.6, no LLM) that discovers permissive JS/TS
repos, auto-detects each repo's build/test profile, mines `fix:` commits from git
history, and proves each one RED→GREEN in Docker. Verified challenges are written as
`challenge-*.json`, then `npm run publish` upserts them into Supabase with the
service-role key. Never triggered by a user request; not exposed as an HTTP endpoint.
See [BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md).

This separation means the runtime app has no GitHub token and no LLM dependency, and the
grader's hot path is small and predictable.

---

## Single Challenge Lifecycle

```
[offline, pipeline path]                    [online, user path]

GitHub repo discovered                       User opens challenge browser
        │                                              │
        ▼                                              ▼
Permissive + supported filter                 List published challenges
        │                                              │
        ▼                                              ▼
Auto-profiled (runner/image/build)            User opens a challenge
        │                                              │
        ▼                                              ▼
fix: commits mined from git log               GET visible file (broken snapshot)
        │                                       from the grader
        ▼                                              │
RED→GREEN validated in Docker                          ▼
(proof_tests captured)                         Editor opens; user edits, clicks Run
        │                                              │
        ▼                                              ▼
challenge-*.json emitted                       POST /run  (grade, no record) ↺ iterate
(with reference_diff)                                  │
        │                                              ▼
        ▼                                       POST /submit
npm run publish → upsert                          ├─ grader runs real tests in Docker
  repos / challenges /                            ├─ proof_tests flip GREEN?
  challenge_solutions                             ├─ insert submissions row
        │                                          └─ on pass: reveal reference_diff
        ▼                                              │
status = 'published'  ─────────────────────────▶ Results: per-proof-test pass/fail
                                                  + reference diff on success
```

Things that shape downstream design:

- The editor only ever sees `visible_files`, seeded at the broken snapshot. Test files
  are overlaid by the grader, never sent to the client. See
  [file-routing.md](file-routing.md).
- `reference_diff` lives in `challenge_solutions`, which has no RLS read policy — only
  the grader (service role) can read it, and only returns it after a pass.
- Grading is deterministic: same files → same Docker run → same proof-test result.

---

## Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Frontend | Next.js 16 (App Router) + React 19 | `/` marketing, `/app/*` auth-gated product. Editor surface uses **CodeMirror**. Deploys to Vercel. |
| Editor runtime | CodeMirror | In-browser editing only. Correctness is decided by the grader, not in the browser — there is no Sandpack/preview grading. |
| Database | Supabase PostgreSQL | Single DB shared by app, pipeline, and grader. Schema in [file-routing.md](file-routing.md). |
| Auth | Better Auth | Session-based; app-layer authorization. User ids are TEXT (`public."user"`). Migrated off Supabase Auth (see `migrations/20260601_repoint_fks_to_better_auth.sql`). Details in [arch-auth.md](arch-auth.md). |
| Pipeline toolchain | `packages/` (Node ≥ 22.6, no LLM) | `validator` (mine + RED→GREEN), `publisher` (upsert), `grader` (HTTP grading). Requires Docker. |
| Grading engine | Docker + repo's real test suite | One image per `(repo, lockfile-hash)`; overlay user files; run jest/mocha/vitest. Runs on a Docker-capable host (not Vercel). |
| Repo source | GitHub Search API + `git clone` | Discovery searches; validator/grader clone into `.cache/repos`. Languages: **JavaScript, TypeScript**. |
| Hosting (frontend) | Vercel | Reaches the grader via `NEXT_PUBLIC_GRADER_URL`. |
| Hosting (grader) | Docker-capable host | Not Vercel — needs the Docker daemon. |
| Hosting (database/auth) | Supabase | Postgres + Better Auth tables in one project. |

There is **no** FastAPI, Judge0, Sandpack-based grading, Playwright grader, Gemini, or
ExplainThisRepo — all retired with the synthetic-ticket pipeline.

---

## Where to Read Next

- [mvp-scope.md](mvp-scope.md) — what ships in v1 and what's out of scope.
- [arch-auth.md](arch-auth.md) — Better Auth session model and protected routes.
- [page-ticket-workspace.md](page-ticket-workspace.md) — the workspace UI: editor, run/submit, results, reference diff.
- [file-routing.md](file-routing.md) — canonical DB schema + file/submission flow.
- [frontend-execution.md](frontend-execution.md) — the in-browser CodeMirror editor and iterative run loop.
- [backend-execution.md](backend-execution.md) — the Docker grader service: images, overlay, RED→GREEN grading.
- [BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md) — the offline mining + validation + publish toolchain.
- [rules.md](rules.md) — challenge selection and quality rules the pipeline output must conform to.
- [blueprint-contradictions.md](blueprint-contradictions.md) — historical risk log from the retired synthetic pipeline (superseded).
