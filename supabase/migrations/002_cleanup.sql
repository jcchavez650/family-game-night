-- Nightly housekeeping for Family Game Night.
-- Deletes old rooms and chat; keeps fg_results (scoreboard, streaks, badges) forever.

create or replace function public.fg_cleanup()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  n_done int; n_lobby int; n_stale int; n_msgs int;
begin
  -- Finished games: hidden from the home screen after 1 day; "Play again" works for 7 days.
  delete from fg_rooms where status = 'done' and updated_at < now() - interval '7 days';
  get diagnostics n_done = row_count;

  -- Lobbies nobody joined.
  delete from fg_rooms where status = 'lobby' and updated_at < now() - interval '3 days';
  get diagnostics n_lobby = row_count;

  -- Games abandoned mid-play (no move in 30 days).
  delete from fg_rooms where status = 'playing' and updated_at < now() - interval '30 days';
  get diagnostics n_stale = row_count;

  -- Chat and reactions: older than 7 days, or for rooms that no longer exist.
  delete from fg_messages m
   where m.created_at < now() - interval '7 days'
      or not exists (select 1 from fg_rooms r where r.code = m.room);
  get diagnostics n_msgs = row_count;

  return json_build_object('done', n_done, 'lobby', n_lobby, 'stale', n_stale, 'messages', n_msgs);
end;
$$;

revoke all on function public.fg_cleanup() from public, anon, authenticated;

-- Every night at 2:17 AM Pacific (10:17 UTC).
select cron.unschedule('fg-cleanup') where exists (select 1 from cron.job where jobname = 'fg-cleanup');
select cron.schedule('fg-cleanup', '17 10 * * *', $$select public.fg_cleanup()$$);
