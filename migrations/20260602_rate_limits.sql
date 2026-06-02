-- Fixed-window rate limiting backed by Postgres so the limit holds across
-- Vercel serverless instances (in-memory counters would leak per-instance).
-- One row per key; the window resets lazily on the first hit after it expires.

create table if not exists rate_limits (
  key text primary key,
  count integer not null default 0,
  window_start timestamptz not null default now()
);

-- Atomic check-and-increment. Returns whether this hit is allowed, how many
-- requests remain in the current window, and seconds until the window resets.
-- The single upsert + RETURNING makes the increment race-free under concurrency.
create or replace function check_rate_limit(
  p_key text,
  p_max integer,
  p_window_seconds integer
) returns table(allowed boolean, remaining integer, retry_after integer)
language plpgsql
as $$
declare
  v_now timestamptz := now();
  v_count integer;
  v_window_start timestamptz;
begin
  insert into rate_limits (key, count, window_start)
  values (p_key, 1, v_now)
  on conflict (key) do update
    set
      count = case
        when rate_limits.window_start < v_now - make_interval(secs => p_window_seconds)
          then 1
        else rate_limits.count + 1
      end,
      window_start = case
        when rate_limits.window_start < v_now - make_interval(secs => p_window_seconds)
          then v_now
        else rate_limits.window_start
      end
  returning count, window_start into v_count, v_window_start;

  return query select
    v_count <= p_max,
    greatest(0, p_max - v_count),
    case
      when v_count <= p_max then 0
      else ceil(extract(epoch from (v_window_start + make_interval(secs => p_window_seconds) - v_now)))::integer
    end;
end;
$$;

-- Service-role only; deny everyone else (the admin client bypasses RLS).
alter table rate_limits enable row level security;
