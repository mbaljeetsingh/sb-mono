-- Club members (#64): a player links their name in a club to their account.
--
-- * club_keys: one join key per club. The owner shares /c/{id}?join={key};
--   anyone holding it can claim a name that isn't claimed yet. Reusable
--   until the owner resets it. The club id alone is public (it is on every
--   club match), so the key is what makes a link an invitation. No client
--   role reads the table; the functions below do.
-- * club_members: who linked which name. One name per account in a club,
--   one account per name. Linking gives no rights: it puts the account's
--   display name and avatar beside the name (both already public profile
--   fields) and lists the club under the member's clubs. `role` is there
--   for club admins, which come next; every member is a player for now.
-- * A removed player's link stays, like their name on past results. The
--   owner can unlink anyone, a member themselves.

create table public.club_keys (
    club_id   text primary key references public.clubs(id) on delete cascade,
    join_key  text not null
);
alter table public.club_keys enable row level security;
revoke all on public.club_keys from public, anon, authenticated;

create table public.club_members (
    club_id     text not null references public.clubs(id) on delete cascade,
    user_id     uuid not null references auth.users(id) on delete cascade,
    player_id   text not null,
    role        text not null default 'player' check (role in ('player', 'admin')),
    created_at  timestamptz not null default now(),
    primary key (club_id, user_id),
    unique (club_id, player_id)
);
create index club_members_user_id_idx on public.club_members (user_id);
alter table public.club_members enable row level security;
revoke all on public.club_members from public, anon, authenticated;

-- The owner's join key, minted on first ask; a reset replaces it, so every
-- copy of the old link stops working at once.
create or replace function public.club_join_key(p_club_id text, p_reset boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_key text;
begin
    if not exists (
        select 1 from public.clubs where id = p_club_id and owner_id = auth.uid()
    ) then
        raise exception 'only the club''s owner can invite players' using errcode = '42501';
    end if;
    select join_key into v_key from public.club_keys where club_id = p_club_id;
    if v_key is null or p_reset then
        v_key := public.new_match_key();
        insert into public.club_keys (club_id, join_key) values (p_club_id, v_key)
        on conflict (club_id) do update set join_key = excluded.join_key;
    end if;
    return v_key;
end;
$$;
revoke execute on function public.club_join_key(text, boolean) from public, anon;
grant execute on function public.club_join_key(text, boolean) to authenticated;

-- Whether a join link still works, for the page it opens (signed in or not).
create or replace function public.check_club_join_key(p_club_id text, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.club_keys
        where club_id = p_club_id and join_key = p_key
    );
$$;
grant execute on function public.check_club_join_key(text, text) to anon, authenticated;

-- Link the caller to a name in the club: with the join key, or as the owner.
-- Already linked, it moves the caller's link to the new name (one row per
-- account, so whatever the row carries stays with them).
create or replace function public.join_club(p_club_id text, p_key text, p_player_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_club public.clubs;
begin
    if auth.uid() is null then
        raise exception 'Sign in to link your name' using errcode = '42501';
    end if;
    select * into v_club from public.clubs where id = p_club_id;
    if not found then
        raise exception 'This club no longer exists' using errcode = 'P0002';
    end if;
    if v_club.owner_id is distinct from auth.uid() and not exists (
        select 1 from public.club_keys
        where club_id = p_club_id and join_key = p_key
    ) then
        raise exception 'This invite link no longer works. Ask the club''s owner for a new one.'
            using errcode = '42501';
    end if;
    if not exists (
        select 1 from jsonb_array_elements(v_club.players) as p
        where p->>'id' = p_player_id
          and coalesce((p->>'isRemoved')::boolean, false) = false
    ) then
        raise exception 'That name isn''t in the club' using errcode = 'P0002';
    end if;
    begin
        insert into public.club_members (club_id, user_id, player_id)
        values (p_club_id, auth.uid(), p_player_id)
        on conflict (club_id, user_id) do update set player_id = excluded.player_id;
    exception when unique_violation then
        raise exception 'Someone has already linked that name' using errcode = '23505';
    end;
end;
$$;
revoke execute on function public.join_club(text, text, text) from public, anon;
grant execute on function public.join_club(text, text, text) to authenticated;

-- Unlink a name: the club's owner, or the member it is linked to.
create or replace function public.unlink_club_player(p_club_id text, p_player_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    delete from public.club_members m
    where m.club_id = p_club_id
      and m.player_id = p_player_id
      and (
          m.user_id = auth.uid()
          or exists (
              select 1 from public.clubs c
              where c.id = p_club_id and c.owner_id = auth.uid()
          )
      );
    if not found then
        raise exception 'Only the club''s owner or that player can unlink this name'
            using errcode = '42501';
    end if;
end;
$$;
revoke execute on function public.unlink_club_player(text, text) from public, anon;
grant execute on function public.unlink_club_player(text, text) to authenticated;

-- The club's linked names, for anyone with the club link: the account's
-- public profile (display name, avatar), never its id. The club's owner also
-- gets the start of each email (ra•••@gmail.com) to tell accounts apart;
-- everyone else gets null.
create or replace function public.get_club_members(p_club_id text)
returns table (
    player_id text,
    display_name text,
    avatar_url text,
    is_me boolean,
    email_hint text
)
language sql
stable
security definer
set search_path = ''
as $$
    select m.player_id, u.display_name, u.avatar_url,
           coalesce(m.user_id = auth.uid(), false),
           case when c.owner_id = auth.uid() and a.email like '%@%' then
               left(split_part(a.email, '@', 1),
                    case when length(split_part(a.email, '@', 1)) > 3 then 2 else 1 end)
               || '•••@' || split_part(a.email, '@', 2)
           end
    from public.club_members m
    join public.clubs c on c.id = m.club_id
    left join public.users u on u.id = m.user_id
    left join auth.users a on a.id = m.user_id
    where m.club_id = p_club_id
    order by m.created_at;
$$;
grant execute on function public.get_club_members(text) to anon, authenticated;

-- The clubs the caller has linked a name in and doesn't own, for /clubs.
create or replace function public.get_my_memberships()
returns table (club_id text, club_name text, sports text[], player_id text, player_name text)
language sql
stable
security definer
set search_path = ''
as $$
    select c.id, c.name, c.sports, m.player_id,
           (select p->>'name' from jsonb_array_elements(c.players) as p
            where p->>'id' = m.player_id limit 1)
    from public.club_members m
    join public.clubs c on c.id = m.club_id
    where m.user_id = auth.uid()
      and c.owner_id is distinct from auth.uid()
    order by c.updated_at desc;
$$;
revoke execute on function public.get_my_memberships() from public, anon;
grant execute on function public.get_my_memberships() to authenticated;
