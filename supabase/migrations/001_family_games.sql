-- Family Game Night schema (already applied to the live project; kept here for reference / rebuilding)
create table if not exists public.fg_rooms (
  code text primary key check (code ~ '^[A-Z]{4}$'),
  game text not null,
  status text not null default 'lobby' check (status in ('lobby','playing','done')),
  players jsonb not null default '[]'::jsonb,
  state jsonb,
  version int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.fg_results (
  id bigint generated always as identity primary key,
  room text, game text not null, players jsonb not null, winners jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.fg_rooms enable row level security;
alter table public.fg_results enable row level security;
create policy fg_rooms_select on public.fg_rooms for select to anon, authenticated using (true);
create policy fg_rooms_insert on public.fg_rooms for insert to anon, authenticated with check (true);
create policy fg_rooms_update on public.fg_rooms for update to anon, authenticated using (true) with check (true);
create policy fg_results_select on public.fg_results for select to anon, authenticated using (true);
create policy fg_results_insert on public.fg_results for insert to anon, authenticated with check (true);
grant select, insert, update on public.fg_rooms to anon, authenticated;
grant select, insert on public.fg_results to anon, authenticated;
grant usage, select on sequence public.fg_results_id_seq to anon, authenticated;
alter table public.fg_rooms replica identity full;
alter publication supabase_realtime add table public.fg_rooms;
create index if not exists fg_rooms_updated on public.fg_rooms(updated_at desc);

-- push subscriptions: written only through the fg_save_sub function
create table if not exists public.fg_push_subs (
  endpoint text primary key, player_id text not null, sub jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists fg_push_subs_player on public.fg_push_subs(player_id);
alter table public.fg_push_subs enable row level security;
create or replace function public.fg_save_sub(p_endpoint text, p_player text, p_sub jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.fg_push_subs(endpoint, player_id, sub) values (p_endpoint, p_player, p_sub)
  on conflict (endpoint) do update set player_id = excluded.player_id, sub = excluded.sub;
$$;
revoke all on function public.fg_save_sub(text,text,jsonb) from public;
grant execute on function public.fg_save_sub(text,text,jsonb) to anon, authenticated;

-- messages & reactions
create table if not exists public.fg_messages (
  id bigint generated always as identity primary key,
  room text not null, player_id text not null, name text not null, emoji text,
  text text not null check (char_length(text) between 1 and 120),
  kind text not null default 'msg' check (kind in ('msg','react','nudge')),
  created_at timestamptz not null default now()
);
create index if not exists fg_messages_room on public.fg_messages(room, created_at desc);
alter table public.fg_messages enable row level security;
create policy fg_msg_select on public.fg_messages for select to anon, authenticated using (true);
create policy fg_msg_insert on public.fg_messages for insert to anon, authenticated with check (true);
grant select, insert on public.fg_messages to anon, authenticated;
grant usage, select on sequence public.fg_messages_id_seq to anon, authenticated;
alter publication supabase_realtime add table public.fg_messages;

-- private config (VAPID keys). Service role only. Values are NOT stored in this repo:
--   insert into public.fg_config(key,value) values ('vapid_public','...'),('vapid_private','...');
create table if not exists public.fg_config (key text primary key, value text not null);
alter table public.fg_config enable row level security;
revoke all on public.fg_config from anon, authenticated;
