# backlogged — File Routing & Database Schema

## Overview

backlogged presents users with real engineering challenges — each one a maintainer's
`fix:` commit, mechanically proven RED→GREEN (see
[BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md)). When a user opens a challenge, only
its **visible files** (the source files the maintainer touched) are loaded into the
editor at their **broken-snapshot** contents. The user edits them and submits; the
Docker grader runs the repo's real test suite against the edit.

This doc is the canonical home for the **database schema** and the **file/submission
flow**. The execution engine lives in [backend-execution.md](backend-execution.md) (the
grader). The in-browser editor lives in [frontend-execution.md](frontend-execution.md).

> Single execution model. There is no `frontend`/`backend`/`fullstack` split anymore —
> every challenge is graded the same way: real tests in Docker. The retired synthetic
> pipeline's `tickets` / `ticket_files` / `scenarios` / `scenario_checks` / `test_cases`
> tables no longer exist.

---

## System Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                       │
│   Next.js 16 app · CodeMirror editor · Better Auth session    │
└───────────────┬───────────────────────────────┬──────────────┘
                │ GET visible file (broken)      │ run / submit (Bearer)
                ▼                                 ▼
        ┌───────────────┐               ┌───────────────────────┐
        │   Supabase    │◀──────────────│   Grader service      │
        │  (Postgres +  │  service role │  (Hono on Docker host) │
        │  Better Auth) │  reads/writes │                        │
        │               │               │  builds image per      │
        │  repos        │               │  (repo, lockfile-hash),│
        │  challenges   │               │  overlays user files,  │
        │  challenge_   │               │  runs real test suite, │
        │   solutions   │               │  returns proof results │
        │  submissions  │               └───────────┬────────────┘
        │  profiles     │                           │ clones repo (cache)
        └───────┬───────┘                           ▼
                ▲                          GitHub (clone only,
                │ service-role upsert        at grade/publish time)
                │ (offline)
      ┌─────────┴──────────────────────────────────────────────┐
      │  IssueCode pipeline (offline): discover → auto-profile   │
      │  → mine fix: commits → RED→GREEN validate → publish      │
      └──────────────────────────────────────────────────────────┘
```

The browser **never** sees the reference diff or GitHub tokens. It reads visible files
and posts edits to the grader; the grader holds the service-role key.

---

## File Routing

### Visible files

`challenges.visible_files` is a JSON array of source paths the maintainer's fix touched
(e.g. `["src/lib/isLength.js"]`). These are the only files the user may edit. The editor
seeds each one from the **broken snapshot** via the grader:

```
GET {GRADER_URL}/api/challenges/:id/files/:path
→ git show <broken_sha>:<path>   (rejected 404 if path ∉ visible_files)
```

Test files are **not** shown to the user — the grader overlays the fixed test files
itself at grade time, so the proof tests exist on the broken snapshot.

### Submission shape

The client posts a flat map of every visible file's full contents:

```
POST {GRADER_URL}/api/challenges/:id/run     # iterative, records nothing
POST {GRADER_URL}/api/challenges/:id/submit  # records a submission, reveals diff on pass
Authorization: Bearer <better-auth session token>

{ "files": { "src/lib/isLength.js": "<full file contents>" } }
```

The grader builds the overlay from these files + the challenge's fixed test files and
runs the test suite once. See [backend-execution.md](backend-execution.md).

---

## Database Schema

Canonical schema. Source: `migrations/20260530_replace_tickets_with_challenges.sql`
(challenges model) and `migrations/20260601_repoint_fks_to_better_auth.sql` (user FKs).

```sql
-- 2.1  One row per discovered, permissive, supported repo.
create table public.repos (
  id              uuid primary key default gen_random_uuid(),
  full_name       text unique not null,        -- "iamkun/dayjs"
  stars           int  not null,
  language        text not null,               -- 'JavaScript' | 'TypeScript'
  license         text not null,               -- SPDX id, uppercase: 'MIT'
  default_branch  text not null,
  clone_url       text not null,
  size_kb         int,
  -- detectProfile() output. The grader rehydrates this to build images / run tests.
  -- { image, installCmd, buildCmd?, testRunner, reporter, srcPathRe, testPathRe }
  profile         jsonb not null,
  discovered_at   timestamptz not null default now()
);

-- 2.2  One row per verified bug.
create table public.challenges (
  id              uuid primary key default gen_random_uuid(),
  repo_id         uuid not null references public.repos(id) on delete cascade,
  pr_number       int,
  fix_sha         text not null,
  broken_sha      text not null,               -- = fix_sha^ (parent)
  issue_title     text not null,
  issue_body      text,
  difficulty      text not null check (difficulty in ('easy','medium','hard')),
  visible_files   jsonb not null,              -- ["src/lib/isLength.js"]
  test_files      jsonb not null,              -- [{ path, kind: 'from-pr'|'backported'|'ai' }]
  proof_tests     jsonb not null,              -- test titles that must flip RED->GREEN
  src_loc_changed int,
  image_tag       text,                        -- 'issuecode-<repo-slug>:<lockfile-hash>'
  image_built_at  timestamptz,
  status          text not null default 'published'
                       check (status in ('draft','published','retired')),
  created_at      timestamptz not null default now(),
  unique (repo_id, fix_sha)
);
create index on public.challenges (status, difficulty);
create index on public.challenges (repo_id);

-- 2.3  The maintainer reference diff, isolated so RLS can hide it from the browser.
create table public.challenge_solutions (
  challenge_id    uuid primary key references public.challenges(id) on delete cascade,
  reference_diff  text not null
);

-- 2.4  One row per user attempt. user_id is TEXT (Better Auth user.id).
create table public.submissions (
  id                  uuid primary key default gen_random_uuid(),
  challenge_id        uuid not null references public.challenges(id) on delete cascade,
  user_id             text not null references public."user"(id) on delete cascade,
  files               jsonb not null,          -- { "src/lib/x.js": "<full file contents>" }
  outcome             text not null check (outcome in ('passed','failed','error')),
  fixed_proof_tests   jsonb,
  failing_titles      jsonb,
  duration_ms         int,
  runner_log_tail     text,                    -- last ~2KB of container output
  submitted_at        timestamptz not null default now()
);
create index on public.submissions (user_id, submitted_at desc);
create index on public.submissions (challenge_id, outcome);
```

`public.profiles` (user accounts) is retained; its `id` was repointed from
`auth.users` (uuid) to Better Auth `public."user"(id)` (text) in the 2026-06-01
migration. **There is no `completed_tickets` table** — completion is derived from
`submissions.outcome = 'passed'`.

### Row-level security

```sql
-- Anyone can read repos and PUBLISHED challenges.
create policy "public read repos"        on public.repos      for select using (true);
create policy "public read published challenges"
  on public.challenges for select using (status = 'published');
-- challenge_solutions: NO read policy -> only service_role (the grader) can read it.
```

Submission/profile authorization now lives in the **app layer** via the Better Auth
session; the server uses the service-role key (which bypasses RLS) for user-scoped
reads/writes. The old `auth.uid()`-based submission policies were dropped in the
2026-06-01 migration.

---

## Environment Variables

```env
# Supabase (shared by app, publisher, grader)
SUPABASE_URL= / NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_ANON_KEY= / NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server / grader only — never bundle into the client
# Frontend → grader
NEXT_PUBLIC_GRADER_URL=
```

---

## Key Rules

- Only `visible_files` are editable, and they are seeded from the **broken snapshot**.
  Test files are never sent to the client.
- The browser never receives `reference_diff` until a submission **passes** (`/submit`).
- `submissions` records every attempt. Completion = "has a `submissions` row with
  `outcome = 'passed'`" — there is no separate completion table.
- The grader holds the service-role key and verifies the user's Better Auth bearer
  token; the client cannot read solutions or write submissions directly.
