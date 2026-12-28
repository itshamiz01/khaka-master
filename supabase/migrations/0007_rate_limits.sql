-- 0007_rate_limits.sql
-- Postgres-backed rate limiting. No external service (no Redis): at this scale a
-- single upsert per check is cheaper than a new dependency, and it is shared across
-- every serverless instance, which an in-process counter would not be.

create table if not exists public.rate_limits (
  key          text        primary key,
  window_start timestamptz not null default now(),
  hits         integer     not null default 0,
  constraint rate_limits_hits_check check (hits >= 0)
);

-- Deny by default: no policies, so anon/authenticated cannot read or write this
-- table directly. Only the SECURITY DEFINER function below may touch it.
alter table public.rate_limits enable row level security;

create index if not exists rate_limits_window_idx on public.rate_limits (window_start);

/**
 * Fixed-window counter. One round trip, atomic, safe under concurrency.
 * Returns allowed=false plus the number of seconds until the window resets.
 */
create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_row public.rate_limits;
  v_cutoff timestamptz := v_now - make_interval(secs => greatest(p_window_seconds, 1));
begin
  if p_key is null or length(p_key) = 0 or p_limit is null or p_limit < 1 then
    -- Malformed call: fail closed for the caller's own protection rather than
    -- silently letting everything through.
    return query select false, 60;
    return;
  end if;

  insert into public.rate_limits as rl (key, window_start, hits)
  values (left(p_key, 200), v_now, 1)
  on conflict (key) do update
    set hits = case
                 when rl.window_start > v_cutoff then rl.hits + 1
                 else 1
               end,
        window_start = case
                         when rl.window_start > v_cutoff then rl.window_start
                         else v_now
                       end
  returning rl.* into v_row;

  if v_row.hits > p_limit then
    return query
      select false,
             greatest(
               1,
               ceil(extract(epoch from (v_row.window_start + make_interval(secs => greatest(p_window_seconds, 1)) - v_now)))
             )::integer;
  else
    return query select true, 0;
  end if;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public;
grant execute on function public.check_rate_limit(text, integer, integer) to anon, authenticated, service_role;

-- Housekeeping: drop windows nobody can still be limited by. pg_cron is present on
-- Supabase; if it is not, the function call is skipped and the table stays small
-- anyway (one row per client per endpoint).
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule(
    'rate_limits_cleanup',
    '17 * * * *',
    $cron$ delete from public.rate_limits where window_start < now() - interval '2 days' $cron$
  );
exception
  when others then
    raise notice 'pg_cron unavailable, skipping rate_limits_cleanup schedule: %', sqlerrm;
end;
$$;
