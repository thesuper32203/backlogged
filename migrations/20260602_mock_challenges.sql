-- Pivot: drop the mined-challenge pipeline model and replace it with hand-authored /
-- LLM-generated single-file "mock" challenges, graded by Piston + reviewed by an LLM
-- coaching persona. No Docker, no repos, no reference diffs.
--
-- The mentor framing: each challenge is a developer (intern→senior) stuck on a bug who
-- asks for help. The user plays the mentor: edits their file, requests feedback (capped
-- at 3 attempts), and the LLM coaches them on the fix.

begin;

-- 1. Tear down the pipeline schema (children first). repos has no role in the new model.
drop table if exists public.submissions cascade;
drop table if exists public.challenge_solutions cascade;
drop table if exists public.challenges cascade;
drop table if exists public.repos cascade;

-- 2. Challenges: one row per authored bug scenario.
create table public.challenges (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,                 -- "average() crashes on an empty list"
  description         text not null,                 -- the bug, markdown
  expected_behavior   text not null,                 -- what the fix should do
  acceptance_criteria jsonb not null default '[]',   -- string[] checklist (human-facing)
  constraints         jsonb not null default '[]',   -- string[] bullets
  language            text not null,                 -- 'python' | 'javascript' | 'typescript'
  file_name           text not null,                 -- 'stats.py'
  broken_code         text not null,                 -- starter code shown to the user
  entry_function      text not null,                 -- function the harness invokes, e.g. 'average'
  difficulty          text not null default 'easy'
                        check (difficulty in ('easy','medium','hard')),
  -- The dev who needs help.
  persona_name        text not null default 'Alex Chen',
  persona_level       text not null default 'junior'
                        check (persona_level in ('intern','junior','mid','senior')),
  persona_channel     text not null default '#help-needed',
  persona_message     text not null,                 -- their ask-for-help message
  -- Machine checks, hidden from the browser via RLS.
  test_cases          jsonb not null default '[]',   -- [{name, args:[...], expected:<any>}]
  status              text not null default 'draft'
                        check (status in ('draft','approved','published')),
  created_at          timestamptz not null default now()
);

create index on public.challenges (status, difficulty);

-- 3. Solutions: the reference fix, isolated so RLS hides it from the browser.
create table public.challenge_solutions (
  challenge_id  uuid primary key references public.challenges(id) on delete cascade,
  solution_code text not null
);

-- 4. Reviews: one row per feedback attempt (max 3 per user+challenge, enforced in app).
create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  challenge_id  uuid not null references public.challenges(id) on delete cascade,
  user_id       text not null references public."user"(id) on delete cascade,
  user_code     text not null,
  test_results  jsonb not null default '[]',         -- [{name, passed, got?, error?}]
  all_passed    boolean not null default false,
  ai_feedback   text,                                -- coaching reply (mentor voice)
  created_at    timestamptz not null default now()
);

create index on public.reviews (user_id, challenge_id, created_at desc);
create index on public.reviews (challenge_id, all_passed);

-- 5. Admin gate: role on profiles.
alter table public.profiles
  add column if not exists role text not null default 'user'
    check (role in ('user','admin'));

-- 6. RLS. Authorization is enforced in the app layer via the Better Auth session;
--    the server reads/writes with the service-role key (which bypasses RLS).
alter table public.challenges          enable row level security;
alter table public.challenge_solutions enable row level security;
alter table public.reviews             enable row level security;

-- Anyone may read PUBLISHED challenges (browse + detail). Drafts/approved are admin-only
-- and reached through the service-role client.
create policy "public read published challenges"
  on public.challenges for select using (status = 'published');

-- challenge_solutions + reviews: NO anon/auth read policy -> service_role only.

commit;
