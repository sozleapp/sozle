-- =============================================================================
-- Sözlə — Supabase schema for the /admin word-curation panel.
--
-- Run this once in your Supabase project (SQL Editor → New query → Run).
-- BEFORE RUNNING: change the admin secret on the marked line below.
--
-- How it works / security model:
--   • word_overrides holds one row per curated word: approved or rejected.
--   • Anyone (anon key) may READ the table — the game needs the current pool.
--   • NOBODY may write it directly (no insert/update/delete policy). All writes
--     go through set_word_decision(), a SECURITY DEFINER function that first
--     checks a secret. So the admin password lives only here in the database and
--     is never shipped in the website's JavaScript bundle.
-- =============================================================================

-- 1) The admin secret — stored in a private table the anon key can NEVER read
--    (row-level security with no select policy). Re-running this schema is safe:
--    it seeds a default the FIRST time only (on conflict do nothing), so an
--    existing custom secret is never overwritten and you can never get locked
--    out by re-running it.
--
--    ⚠️ CHANGE THE PASSWORD after first run (the default below is public because
--    it's in this repo). Set a long, random value from the Supabase SQL editor:
--
--        update public.admin_secret set secret = 'YOUR-STRONG-SECRET' where id = 1;
--
--    verify_admin_secret sleeps 0.3s per call to throttle brute force.
create table if not exists public.admin_secret (
  id     int primary key default 1,
  secret text not null,
  constraint admin_secret_one_row check (id = 1)
);
-- Seed a working default so /admin is usable immediately and re-runs never lock
-- you out. Does nothing if you've already set your own secret.
insert into public.admin_secret (id, secret) values (1, 'YOUR-STRONG-SECRET')
on conflict (id) do nothing;
alter table public.admin_secret enable row level security;
-- No policies at all ⇒ the anon/public key cannot select, insert or update it.
-- Only SECURITY DEFINER functions below (and the service role) can read it.

create or replace function public.sozle_admin_secret()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select secret from public.admin_secret where id = 1
$$;
-- keep the secret private: do not grant execute to anon/authenticated
revoke all on function public.sozle_admin_secret() from public, anon, authenticated;

-- 2) The data.
create table if not exists public.word_overrides (
  word       text primary key,
  len        smallint not null,
  decision   text not null check (decision in ('approved', 'rejected', 'blocked')),
  updated_at timestamptz not null default now()
);
-- If upgrading an existing DB, widen the old constraint to allow 'blocked':
alter table public.word_overrides drop constraint if exists word_overrides_decision_check;
alter table public.word_overrides
  add constraint word_overrides_decision_check
  check (decision in ('approved', 'rejected', 'blocked'));

alter table public.word_overrides enable row level security;

-- public read only (no write policies => anon cannot write directly)
drop policy if exists "word_overrides read" on public.word_overrides;
create policy "word_overrides read"
  on public.word_overrides for select
  using (true);

-- 3) Guarded write: upsert or delete a decision, only with the correct secret.
create or replace function public.set_word_decision(
  p_word text,
  p_len int,
  p_decision text,   -- 'approved' | 'rejected' | 'clear'
  p_secret text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_secret is distinct from public.sozle_admin_secret() then
    raise exception 'unauthorized';
  end if;

  if p_decision = 'clear' then
    delete from public.word_overrides where word = p_word;
  elsif p_decision in ('approved', 'rejected', 'blocked') then
    insert into public.word_overrides (word, len, decision, updated_at)
    values (p_word, p_len, p_decision, now())
    on conflict (word)
    do update set decision = excluded.decision, len = excluded.len, updated_at = now();
  else
    raise exception 'bad decision';
  end if;
end;
$$;

-- 4) Lets the /admin page verify the typed password without exposing it.
--    A fixed 0.3s delay on every call throttles online brute-force attempts
--    against the public key (imperceptible to a human typing their password).
create or replace function public.verify_admin_secret(p_secret text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_sleep(0.3);
  return p_secret is not distinct from public.sozle_admin_secret();
end;
$$;

grant execute on function public.set_word_decision(text, int, text, text) to anon;
grant execute on function public.verify_admin_secret(text) to anon;

-- =============================================================================
-- Missing-word requests: every time a player submits a well-formed guess that
-- isn't in our list, we bump a counter here. The /admin "İstəklər" tab shows
-- them by attempts (descending) so the admin can approve (add to the list) or
-- dismiss them. Anyone may increment (via the RPC) and read; only the admin
-- secret may delete.
-- =============================================================================

create table if not exists public.missing_words (
  word       text primary key,
  len        smallint not null,
  tries      integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.missing_words enable row level security;

drop policy if exists "missing_words read" on public.missing_words;
create policy "missing_words read"
  on public.missing_words for select
  using (true);

-- Public: record one more attempt at a missing word. Server-side debounce: the
-- same word only counts again after 3 seconds, so hammering Enter (or calling
-- the API in a loop) can't inflate the counter; tries is also hard-capped.
create or replace function public.log_missing_word(p_word text, p_len int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- basic sanity: ignore empty / absurdly long tokens
  if p_word is null or char_length(p_word) < 2 or char_length(p_word) > 20 then
    return;
  end if;
  insert into public.missing_words (word, len, tries, updated_at)
  values (p_word, p_len, 1, now())
  on conflict (word)
  do update set
    tries = least(public.missing_words.tries + 1, 9999),
    updated_at = now()
  where public.missing_words.updated_at < now() - interval '3 seconds';
end;
$$;

-- Admin only: drop a request once it's been handled (approved or dismissed).
create or replace function public.resolve_missing_word(p_word text, p_secret text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_secret is distinct from public.sozle_admin_secret() then
    raise exception 'unauthorized';
  end if;
  delete from public.missing_words where word = p_word;
end;
$$;

grant execute on function public.log_missing_word(text, int) to anon;
grant execute on function public.resolve_missing_word(text, text) to anon;

-- =============================================================================
-- Length config: which word lengths are playable. A row here overrides the
-- app's built-in default for that length; lengths with no row use the default.
-- Public read (the game needs it); only the admin secret may change it.
-- =============================================================================

create table if not exists public.length_config (
  len        smallint primary key,
  enabled    boolean not null,
  updated_at timestamptz not null default now()
);

alter table public.length_config enable row level security;

drop policy if exists "length_config read" on public.length_config;
create policy "length_config read"
  on public.length_config for select
  using (true);

create or replace function public.set_length_enabled(p_len int, p_enabled boolean, p_secret text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_secret is distinct from public.sozle_admin_secret() then
    raise exception 'unauthorized';
  end if;
  insert into public.length_config (len, enabled, updated_at)
  values (p_len, p_enabled, now())
  on conflict (len) do update set enabled = excluded.enabled, updated_at = now();
end;
$$;

grant execute on function public.set_length_enabled(int, boolean, text) to anon;

-- =============================================================================
-- Missing-word auto-cleanup: keep the requests list tidy. By default, requests
-- still stuck at <= 2 tries after 5 days are auto-deleted; the admin can turn
-- this off, and can also "clean now" at any try-count threshold.
-- =============================================================================

create table if not exists public.missing_clean_config (
  id           int primary key default 1,
  auto_enabled boolean not null default true,
  constraint missing_clean_one_row check (id = 1)
);
insert into public.missing_clean_config (id, auto_enabled)
values (1, true)
on conflict (id) do nothing;

alter table public.missing_clean_config enable row level security;

drop policy if exists "missing_clean_config read" on public.missing_clean_config;
create policy "missing_clean_config read"
  on public.missing_clean_config for select
  using (true);

-- Admin: toggle the automatic cleanup on/off.
create or replace function public.set_missing_autoclean(p_enabled boolean, p_secret text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_secret is distinct from public.sozle_admin_secret() then
    raise exception 'unauthorized';
  end if;
  update public.missing_clean_config set auto_enabled = p_enabled where id = 1;
end;
$$;

-- Admin: delete all requests with tries <= p_max_tries right now. Returns count.
create or replace function public.clean_missing_words(p_max_tries int, p_secret text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if p_secret is distinct from public.sozle_admin_secret() then
    raise exception 'unauthorized';
  end if;
  with del as (
    delete from public.missing_words where tries <= p_max_tries returning 1
  )
  select count(*) into n from del;
  return n;
end;
$$;

-- The automatic rule: if enabled, drop requests still <= 2 tries after 5 days.
-- Safe to call by anyone (the game calls it opportunistically) and by pg_cron.
create or replace function public.autoclean_missing_words()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  n int := 0;
begin
  if (select auto_enabled from public.missing_clean_config where id = 1) then
    with del as (
      delete from public.missing_words
      where tries <= 2 and updated_at < now() - interval '5 days'
      returning 1
    )
    select count(*) into n from del;
  end if;
  return n;
end;
$$;

grant execute on function public.set_missing_autoclean(boolean, text) to anon;
grant execute on function public.clean_missing_words(int, text) to anon;
grant execute on function public.autoclean_missing_words() to anon;

-- OPTIONAL — true daily automation. Enable the pg_cron extension first
-- (Dashboard → Database → Extensions → pg_cron), then run this once:
--   select cron.schedule('sozle-autoclean-missing', '15 0 * * *',
--     $cron$ select public.autoclean_missing_words(); $cron$);
-- Without cron, the cleanup still runs whenever the admin opens the İstəklər tab.

-- =============================================================================
-- Anonymous leaderboard: every finished WIN posts a row (no names, no user id).
-- The public key may INSERT via a sanity-checked RPC and READ only AGGREGATES
-- (best/average) through a function — raw rows are never exposed. Per (length,
-- mode) the board shows best time, best score, average time and average tries.
-- =============================================================================

create table if not exists public.scores (
  id         bigint generated always as identity primary key,
  length     smallint not null,
  mode       text not null check (mode in ('daily', 'unlimited', 'blitz', 'precision', 'marathon')),
  attempts   smallint not null,
  elapsed_ms integer not null,
  score      integer not null,
  created_at timestamptz not null default now()
);
create index if not exists scores_len_mode_idx on public.scores (length, mode);
-- If upgrading an existing DB, keep the mode constraint in sync:
alter table public.scores drop constraint if exists scores_mode_check;
alter table public.scores add constraint scores_mode_check
  check (mode in ('daily', 'unlimited', 'blitz', 'precision', 'marathon'));

alter table public.scores enable row level security;
-- No select/insert policies ⇒ the anon key can't read raw rows or write directly;
-- everything goes through the SECURITY DEFINER functions below.

-- Public: submit one winning result. Rejects out-of-range junk so the board
-- can't be trivially poisoned.
create or replace function public.submit_score(
  p_length int, p_mode text, p_attempts int, p_elapsed_ms bigint, p_score int
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_mode not in ('daily', 'unlimited', 'blitz', 'precision', 'marathon') then return; end if;
  if p_length < 2 or p_length > 15 then return; end if;
  if p_attempts < 0 or p_attempts > 200 then return; end if;
  if p_elapsed_ms < 500 or p_elapsed_ms > 3600000 then return; end if; -- 0.5s–1h
  if p_score < 0 or p_score > 100000 then return; end if;
  insert into public.scores (length, mode, attempts, elapsed_ms, score)
  values (p_length, p_mode, p_attempts, p_elapsed_ms, p_score);
end;
$$;

-- Public: aggregate stats for one (length, mode). Returns a single JSON object;
-- raw rows never leave the DB.
create or replace function public.leaderboard_stats(p_length int, p_mode text)
returns json
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(json_build_object(
    'plays', count(*),
    'best_time_ms', min(elapsed_ms),
    'best_score', max(score),
    'avg_time_ms', round(avg(elapsed_ms))::int,
    'avg_attempts', round(avg(attempts), 2)
  ), json_build_object('plays', 0))
  from public.scores
  where length = p_length and mode = p_mode;
$$;

grant execute on function public.submit_score(int, text, int, bigint, int) to anon;
grant execute on function public.leaderboard_stats(int, text) to anon;

-- =============================================================================
-- Anonymous analytics events. Devices carry a random uuid (no personal data).
-- The anon key may INSERT via a sanity-checked RPC; raw rows are NEVER readable
-- publicly. The admin dashboard reads secret-gated AGGREGATES only.
-- =============================================================================

create table if not exists public.events (
  id         bigint generated always as identity primary key,
  session    text not null,
  event      text not null,
  props      jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists events_created_idx on public.events (created_at);
create index if not exists events_event_idx on public.events (event, created_at);

alter table public.events enable row level security; -- no policies ⇒ no anon access

-- Public: record one event (whitelisted names, size-capped).
create or replace function public.log_event(p_session text, p_event text, p_props jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_event not in ('app_open', 'game_start', 'game_end') then return; end if;
  if p_session is null or char_length(p_session) < 4 or char_length(p_session) > 64 then return; end if;
  if p_props is null or pg_column_size(p_props) > 2048 then p_props := '{}'::jsonb; end if;
  insert into public.events (session, event, props) values (p_session, p_event, p_props);
end;
$$;

-- Admin: the dashboard aggregates (14-day window for time series / sessions).
create or replace function public.analytics_summary(p_secret text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  result json;
begin
  if p_secret is distinct from public.sozle_admin_secret() then
    raise exception 'unauthorized';
  end if;

  with recent as (
    select * from public.events where created_at >= now() - interval '14 days'
  ),
  day_series as (
    select generate_series(
      date_trunc('day', now()) - interval '13 days',
      date_trunc('day', now()),
      interval '1 day'
    )::date as d
  ),
  per_day as (
    select ds.d,
      count(r.id) filter (where r.event = 'game_end') as plays,
      count(distinct r.session) as players
    from day_series ds
    left join recent r on r.created_at::date = ds.d
    group by ds.d order by ds.d
  ),
  ends as (
    select props from public.events where event = 'game_end'
  ),
  word_stats as (
    select props->>'word' as word,
      count(*) as plays,
      avg(case when (props->>'won')::boolean then 1.0 else 0.0 end) as win_rate,
      avg(coalesce((props->>'attempts')::numeric, 0)) as avg_tries
    from ends
    where coalesce(props->>'word', '') <> ''
    group by 1
  ),
  -- Active session time: sum only the gaps of 5 minutes or less between a
  -- player's events (longer gaps count as idle and are excluded), so the
  -- average reflects time actually spent playing.
  sess_gaps as (
    select session, created_at::date as d,
      extract(epoch from created_at
        - lag(created_at) over (partition by session, created_at::date order by created_at)) as gap_s
    from recent
  ),
  sess as (
    select session, d,
      coalesce(sum(gap_s) filter (where gap_s > 0 and gap_s <= 300), 0) as dur_s
    from sess_gaps group by 1, 2
  ),
  sess_days as (
    select session, count(distinct d) as ndays from sess group by 1
  )
  select json_build_object(
    'days', (select json_agg(json_build_object('d', to_char(d, 'YYYY-MM-DD'), 'plays', plays, 'players', players) order by d) from per_day),
    'totalPlays', (select count(*) from public.events where event = 'game_end'),
    'distinctPlayers', (select count(distinct session) from public.events),
    'winRate', coalesce((select avg(case when (props->>'won')::boolean then 1.0 else 0.0 end) from ends), 0),
    'avgSessionMin', coalesce((select round((avg(dur_s) / 60.0)::numeric, 1) from sess where dur_s > 0), 0),
    'retention', coalesce((select count(*) filter (where ndays >= 2)::numeric / nullif(count(*), 0) from sess_days), 0),
    'hardest', (select coalesce(json_agg(t), '[]'::json) from (
      select word, plays, round(win_rate, 3) as "winRate", round(avg_tries, 2) as "avgTries"
      from word_stats where plays >= 2
      order by (avg_tries + (1 - win_rate) * 3) desc, plays desc limit 8) t),
    'easiest', (select coalesce(json_agg(t), '[]'::json) from (
      select word, plays, round(win_rate, 3) as "winRate", round(avg_tries, 2) as "avgTries"
      from word_stats where plays >= 2
      order by (avg_tries + (1 - win_rate) * 3) asc, plays desc limit 8) t),
    'mostPlayed', (select coalesce(json_agg(t), '[]'::json) from (
      select word, plays, round(win_rate, 3) as "winRate", round(avg_tries, 2) as "avgTries"
      from word_stats order by plays desc limit 8) t),
    'failedWords', (select coalesce(json_agg(t), '[]'::json) from (
      select props->>'word' as word,
        count(*) filter (where not (props->>'won')::boolean) as failures,
        count(*) as plays
      from ends where coalesce(props->>'word', '') <> ''
      group by 1 having count(*) filter (where not (props->>'won')::boolean) > 0
      order by failures desc, plays desc limit 8) t),
    'modes', (select coalesce(json_agg(t), '[]'::json) from (
      select props->>'mode' as mode, count(*) as plays,
        round(avg(case when (props->>'won')::boolean then 1.0 else 0.0 end), 3) as "winRate"
      from ends group by 1 order by plays desc) t),
    'funnel', json_build_object(
      'opens', (select count(*) from public.events where event = 'app_open'),
      'started', greatest(
        (select count(*) from public.events where event = 'game_start'),
        (select count(*) from public.events where event = 'game_end')
      ),
      'completed', (select count(*) from public.events where event = 'game_end'),
      'startRate', coalesce(
        least(1, greatest(
          (select count(*) from public.events where event = 'game_start'),
          (select count(*) from public.events where event = 'game_end')
        )::numeric / nullif((select count(*) from public.events where event = 'app_open'), 0)), 0),
      'completionRate', coalesce(
        (select count(*) from public.events where event = 'game_end')::numeric /
        nullif(greatest(
          (select count(*) from public.events where event = 'game_start'),
          (select count(*) from public.events where event = 'game_end')
        ), 0), 0)
    )
  ) into result;

  return result;
end;
$$;

grant execute on function public.log_event(text, text, jsonb) to anon;
grant execute on function public.analytics_summary(text) to anon;

-- =============================================================================
-- Scheduled daily words. Public clients can read the schedule so every player
-- receives the same word; writes remain behind the existing admin secret RPC.
-- One row per calendar day + word length prevents accidental conflicts.
-- =============================================================================

create table if not exists public.daily_schedule (
  day  date not null,
  len  smallint not null check (len between 2 and 15),
  word text not null,
  primary key (day, len)
);
alter table public.daily_schedule enable row level security;
drop policy if exists "daily schedule is public" on public.daily_schedule;
create policy "daily schedule is public" on public.daily_schedule for select to anon using (true);

create or replace function public.set_daily_word(
  p_day date, p_len int, p_word text, p_secret text
)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_secret is distinct from public.sozle_admin_secret() then raise exception 'unauthorized'; end if;
  if p_len < 2 or p_len > 15 or p_word is null or char_length(p_word) < 2 then
    raise exception 'invalid daily word';
  end if;
  insert into public.daily_schedule(day, len, word)
  values (p_day, p_len, lower(trim(p_word)))
  on conflict (day, len) do update set word = excluded.word;
end;
$$;

create or replace function public.clear_daily_word(p_day date, p_len int, p_secret text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_secret is distinct from public.sozle_admin_secret() then raise exception 'unauthorized'; end if;
  delete from public.daily_schedule where day = p_day and len = p_len;
end;
$$;

grant execute on function public.set_daily_word(date, int, text, text) to anon;
grant execute on function public.clear_daily_word(date, int, text) to anon;
