-- Secret Santa schema: run once in the Supabase SQL editor on an empty project.

create table public.game (
  id int primary key default 1 check (id = 1),
  invite_code text not null,
  locked boolean not null default false
);
-- Placeholder only: set the real code with a separate update so it never lands in the public repo.
insert into public.game (invite_code) values ('CHANGE-ME');

create table public.players (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null unique check (char_length(trim(name)) between 1 and 30),
  age int check (age between 0 and 150),
  is_admin boolean not null default false,
  joined_at timestamptz not null default now()
);

create table public.assignments (
  giver uuid primary key references public.players (user_id) on delete cascade,
  receiver uuid not null references public.players (user_id) on delete cascade
);

alter table public.game enable row level security;
alter table public.players enable row level security;
alter table public.assignments enable row level security;

-- game has no policies and no grants: clients never see the invite code, only game_state().
revoke all on public.game from anon, authenticated;

-- Only people who have joined may read the player list: anyone can create a login without the invite.
-- SECURITY DEFINER stops the policy recursing into itself when it checks the players table.
create function public.is_player()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.players where user_id = auth.uid());
$$;
revoke execute on function public.is_player() from public, anon;
grant execute on function public.is_player() to authenticated;

create policy "players are visible to players" on public.players
  for select to authenticated using ((select public.is_player()));
create policy "players edit own row" on public.players
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
-- Column grant: a player may change only their age, never name or is_admin. Joining goes via join_game().
revoke insert, update, delete on public.players from anon, authenticated;
-- Explicit grants: newer Supabase projects don't grant table access to API roles by default.
grant select on public.players to authenticated;
grant update (age) on public.players to authenticated;

create policy "see only your own match" on public.assignments
  for select to authenticated using (giver = (select auth.uid()));
revoke insert, update, delete on public.assignments from anon, authenticated;
grant select on public.assignments to authenticated;

create function public.join_game(p_name text, p_invite text)
returns public.players
language plpgsql security definer set search_path = ''
as $$
declare
  g public.game;
  p public.players;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  -- Row lock serialises joins, so exactly one first joiner becomes admin.
  select * into g from public.game where id = 1 for update;
  if g.invite_code = 'CHANGE-ME' then
    raise exception 'invite code not set yet';
  end if;
  if g.invite_code is distinct from p_invite then
    raise exception 'wrong invite code';
  end if;
  if g.locked then
    raise exception 'group is locked';
  end if;
  insert into public.players (user_id, name, is_admin)
  values (auth.uid(), trim(p_name), not exists (select 1 from public.players))
  returning * into p;
  return p;
end $$;

create function public.lock_and_draw()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  ids uuid[];
  n int;
begin
  if not exists (select 1 from public.players where user_id = auth.uid() and is_admin) then
    raise exception 'only the admin can lock the group';
  end if;
  perform 1 from public.game where id = 1 and not locked for update;
  if not found then
    raise exception 'group is already locked';
  end if;
  select array_agg(user_id order by random()) into ids from public.players;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then
    raise exception 'need at least 3 players, have %', n;
  end if;
  -- One shuffled cycle: nobody draws themselves and there are no closed pairs.
  insert into public.assignments (giver, receiver)
  select ids[i], ids[i % n + 1] from generate_series(1, n) as i;
  update public.game set locked = true where id = 1;
end $$;

create function public.game_state()
returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object('locked', locked) from public.game where id = 1;
$$;

revoke execute on function public.join_game(text, text), public.lock_and_draw(), public.game_state()
  from public, anon;
grant execute on function public.join_game(text, text), public.lock_and_draw(), public.game_state()
  to authenticated;
