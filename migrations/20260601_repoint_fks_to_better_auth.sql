-- Repoint app FKs from Supabase auth.users (uuid) to Better Auth public."user" (text).
-- Fresh-start migration: existing dev rows in submissions/profiles reference auth.users
-- ids that no longer have a counterpart, so they are discarded.

begin;

-- 1. Drop obsolete RLS policies that compared auth.uid() (uuid) to these columns.
-- They must go before the type change (a column used in a policy can't be altered).
-- Authorization now lives in the app layer via the Better Auth session; the server
-- uses the service-role key (which bypasses RLS) for user-scoped reads/writes.
drop policy if exists "profiles_own_update"          on public.profiles;
drop policy if exists "users insert own submissions" on public.submissions;
drop policy if exists "users read own submissions"   on public.submissions;
-- profiles_public_read (SELECT using true) is intentionally kept.

-- 2. Drop old FKs to auth.users
alter table public.profiles    drop constraint if exists profiles_id_fkey;
alter table public.submissions drop constraint if exists submissions_user_id_fkey;

-- 3. Discard user-scoped dev data (ids belonged to Supabase auth.users)
truncate table public.submissions;
truncate table public.profiles;

-- 4. Convert key columns uuid -> text to match Better Auth user.id
alter table public.profiles    alter column id      type text using id::text;
alter table public.submissions alter column user_id type text using user_id::text;

-- 5. Repoint FKs to Better Auth user table
alter table public.profiles
  add constraint profiles_id_fkey
  foreign key (id) references public."user"(id) on delete cascade;

alter table public.submissions
  add constraint submissions_user_id_fkey
  foreign key (user_id) references public."user"(id) on delete cascade;

commit;
