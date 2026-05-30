-- Replace the AI ticket-gen schema with the issuecode mined-challenge model.
-- Drops the synthetic ticket tables and recreates repos/challenges/challenge_solutions/submissions
-- per issuecode-pipeline IMPLEMENTATION_PRD.md §3. Keeps public.profiles (user accounts) untouched.
-- Completion is now derived from submissions.outcome = 'passed' (the old completed_tickets table is dropped).

-- 1. Drop old tables (children first; cascade clears FKs and owned sequences).
drop table if exists public.scenario_checks cascade;
drop table if exists public.scenarios cascade;
drop table if exists public.test_cases cascade;
drop table if exists public.ticket_files cascade;
drop table if exists public.completed_tickets cascade;
drop table if exists public.submissions cascade;
drop table if exists public.tickets cascade;
drop table if exists public.repos cascade;
drop sequence if exists public.ticket_slug_seq cascade;

-- 2. New schema.

-- 2.1  Repos: one row per discovered + permissive + supported repo.
create table public.repos (
  id              uuid primary key default gen_random_uuid(),
  full_name       text unique not null,            -- "iamkun/dayjs"
  stars           int  not null,
  language        text not null,                   -- 'JavaScript' | 'TypeScript'
  license         text not null,                   -- spdx id (uppercase): 'MIT'
  default_branch  text not null,
  clone_url       text not null,
  size_kb         int,
  -- Output of discover.ts -> detectProfile(). The grader rehydrates this.
  -- Shape: { image, installCmd, buildCmd?, testRunner, reporter, srcPathRe, testPathRe }
  profile         jsonb not null,
  discovered_at   timestamptz not null default now()
);

-- 2.2  Challenges: one row per verified bug.
create table public.challenges (
  id              uuid primary key default gen_random_uuid(),
  repo_id         uuid not null references public.repos(id) on delete cascade,
  pr_number       int,
  fix_sha         text not null,
  broken_sha      text not null,                   -- = fix_sha^ (parent)
  issue_title     text not null,
  issue_body      text,
  difficulty      text not null check (difficulty in ('easy','medium','hard')),
  visible_files   jsonb not null,                  -- ["src/lib/isLength.js"]
  test_files      jsonb not null,                  -- [{path, kind: 'from-pr'|'backported'|'ai'}]
  proof_tests     jsonb not null,                  -- titles that must flip RED->GREEN
  src_loc_changed int,
  image_tag       text,                            -- 'ghcr.io/you/issuecode/iamkun-dayjs:<hash>'
  image_built_at  timestamptz,
  status          text not null default 'published'
                       check (status in ('draft','published','retired')),
  created_at      timestamptz not null default now(),
  unique (repo_id, fix_sha)
);

create index on public.challenges (status, difficulty);
create index on public.challenges (repo_id);

-- 2.3  Solutions: the reference diff, isolated so RLS can hide it from the browser.
create table public.challenge_solutions (
  challenge_id    uuid primary key references public.challenges(id) on delete cascade,
  reference_diff  text not null
);

-- 2.4  Submissions: one row per user attempt.
create table public.submissions (
  id                  uuid primary key default gen_random_uuid(),
  challenge_id        uuid not null references public.challenges(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade,
  files               jsonb not null,              -- { "src/lib/x.js": "<full file contents>" }
  outcome             text not null check (outcome in ('passed','failed','error')),
  fixed_proof_tests   jsonb,
  failing_titles      jsonb,
  duration_ms         int,
  runner_log_tail     text,                        -- last ~2KB of container output
  submitted_at        timestamptz not null default now()
);

create index on public.submissions (user_id, submitted_at desc);
create index on public.submissions (challenge_id, outcome);

-- 3. Row-level security.
alter table public.repos                 enable row level security;
alter table public.challenges            enable row level security;
alter table public.challenge_solutions   enable row level security;
alter table public.submissions           enable row level security;

-- Anyone (anon + authenticated) can read repos and PUBLISHED challenges.
create policy "public read repos"
  on public.repos for select using (true);

create policy "public read published challenges"
  on public.challenges for select using (status = 'published');

-- challenge_solutions: NO read policy -> only service_role (the grader) can read it.
-- The grader fetches reference_diff with the service key; the browser never sees it.

-- submissions: a user can read and create their own; nothing else.
create policy "users read own submissions"
  on public.submissions for select using (auth.uid() = user_id);

create policy "users insert own submissions"
  on public.submissions for insert with check (auth.uid() = user_id);
