-- Player codes: a short code that brings the same player (name, avatar, games, stats, badges)
-- onto another phone. The table is private; the app only reaches it through the two functions below.
create table if not exists public.fg_players (
  code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  player_id text not null unique,
  name text not null,
  emoji text not null,
  updated_at timestamptz not null default now()
);
alter table public.fg_players enable row level security;
revoke all on public.fg_players from anon, authenticated;

-- Get (or create) this player's code, and keep their name and avatar up to date.
create or replace function public.fg_player_code(p_id text, p_name text, p_emoji text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  c text;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if p_id is null or length(p_id) < 8 or length(p_id) > 64 then raise exception 'bad id'; end if;
  select code into c from fg_players where player_id = p_id;
  if c is not null then
    update fg_players set name = left(p_name, 14), emoji = left(p_emoji, 8), updated_at = now() where player_id = p_id;
    return c;
  end if;
  loop
    c := '';
    for i in 1..6 loop c := c || substr(alphabet, 1 + floor(random() * 32)::int, 1); end loop;
    begin
      insert into fg_players(code, player_id, name, emoji) values (c, p_id, left(p_name, 14), left(p_emoji, 8));
      return c;
    exception when unique_violation then
      if exists (select 1 from fg_players where player_id = p_id) then
        return (select code from fg_players where player_id = p_id);
      end if; -- code collision: try another
    end;
  end loop;
end;
$$;

-- Look up a player by code (for "I already play on another phone").
create or replace function public.fg_player_by_code(p_code text)
returns json
language sql
security definer
set search_path = public
as $$
  select json_build_object('id', player_id, 'name', name, 'emoji', emoji)
    from fg_players where code = upper(replace(trim(p_code), ' ', ''));
$$;

revoke all on function public.fg_player_code(text, text, text) from public;
revoke all on function public.fg_player_by_code(text) from public;
grant execute on function public.fg_player_code(text, text, text) to anon, authenticated;
grant execute on function public.fg_player_by_code(text) to anon, authenticated;
