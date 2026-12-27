-- Add the two extended game modes to existing Sözlə leaderboard databases.
alter table public.scores drop constraint if exists scores_mode_check;
alter table public.scores add constraint scores_mode_check
  check (mode in ('daily', 'unlimited', 'blitz', 'precision', 'marathon'));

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
  if p_elapsed_ms < 500 or p_elapsed_ms > 3600000 then return; end if;
  if p_score < 0 or p_score > 100000 then return; end if;
  insert into public.scores (length, mode, attempts, elapsed_ms, score)
  values (p_length, p_mode, p_attempts, p_elapsed_ms, p_score);
end;
$$;

grant execute on function public.submit_score(int, text, int, bigint, int) to anon;
