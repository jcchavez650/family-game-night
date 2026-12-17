-- All automatic cleanup now waits 30 days. Scores (fg_results) are never deleted.
create or replace function public.fg_cleanup()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  n_rooms int; n_msgs int;
begin
  -- Any room (finished, lobby or in progress) with no activity for 30 days.
  delete from fg_rooms where updated_at < now() - interval '30 days';
  get diagnostics n_rooms = row_count;

  -- Chat and reactions older than 30 days, or for rooms that no longer exist.
  delete from fg_messages m
   where m.created_at < now() - interval '30 days'
      or not exists (select 1 from fg_rooms r where r.code = m.room);
  get diagnostics n_msgs = row_count;

  return json_build_object('rooms', n_rooms, 'messages', n_msgs);
end;
$$;
revoke all on function public.fg_cleanup() from public, anon, authenticated;

-- Manual delete from the app: only a player in that game can delete it.
create or replace function public.fg_delete_room(p_code text, p_player text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  delete from fg_rooms
   where code = p_code
     and players @> jsonb_build_array(jsonb_build_object('id', p_player));
  get diagnostics n = row_count;
  if n > 0 then
    delete from fg_messages where room = p_code;
  end if;
  return n > 0;
end;
$$;
revoke all on function public.fg_delete_room(text, text) from public;
grant execute on function public.fg_delete_room(text, text) to anon, authenticated;
