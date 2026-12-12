-- Club admins (#67): the owner makes a linked player an admin, who runs club
-- nights with them: starts and scores club matches, adds, fixes and deletes
-- results, and adds names. The owner alone sets roles, renames or removes
-- names, changes the club and deletes it.
--
-- Roles are read from club_members on every call, by account, and never put
-- in the login token: a role belongs to one club, and an admin the owner
-- demotes loses access on their next write, not when a token refreshes.
--
-- * club_role(club): the caller's role in a club: owner, admin, player, null.
-- * match_role: on a club match the club's owner and its admins are the
--   match's owner. A device's owner key counts for nothing there, so an
--   admin's phone keeps no rights once the role goes; the scorer key (the
--   hand-over link) still works. assert_owner and assert_can_score follow.
-- * create_match: a club match needs the club's owner or an admin and is
--   owned by the club's owner (matches_check_club). It still returns a key,
--   which apps already deployed expect; match_role ignores it.
-- * club_put_name: the one way a name joins a list (add_club_players and
--   join_club_as_new): a name on the list already is kept, a removed one
--   spelled the same comes back with its results, a new one gets an id.
-- * set_club_role: the owner makes a linked player an admin, or a player again.
-- * get_club_members and get_my_memberships return the role;
--   get_clubs_i_run lists the clubs the caller owns or is an admin of.

create or replace function public.club_role(p_club_id text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select case
        when auth.uid() is null then null
        when exists (
            select 1 from public.clubs where id = p_club_id and owner_id = auth.uid()
        ) then 'owner'
        else (
            select role from public.club_members
            where club_id = p_club_id and user_id = auth.uid()
        )
    end;
$$;
grant execute on function public.club_role(text) to anon, authenticated;

create or replace function public.match_role(p_match_id text, p_key text default null)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_owner uuid;
    v_club  text;
    v_keys  public.match_keys;
begin
    select owner_id, club_id into v_owner, v_club from public.matches where id = p_match_id;
    if not found then
        return null;
    end if;
    if v_owner is not null and v_owner = auth.uid() then
        return 'owner';
    end if;
    if v_club is not null and public.club_role(v_club) in ('owner', 'admin') then
        return 'owner';
    end if;
    if p_key is null or length(p_key) = 0 then
        return null;
    end if;
    select * into v_keys from public.match_keys where match_id = p_match_id;
    -- An owner key only makes the owner of a match outside a club.
    if v_club is null and v_keys.owner_key = p_key then
        return 'owner';
    end if;
    if v_keys.scorer_key = p_key then
        return 'scorer';
    end if;
    return null;
end;
$$;

create or replace function public.create_match(p_match jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_id    text := p_match->>'id';
    v_club  text := nullif(p_match->>'club_id', '');
    v_owner uuid := case
        when auth.uid() is not null and public.authorize('match.create') then auth.uid()
    end;
    v_match jsonb;
    v_cols  text;
    v_key   text := public.new_match_key();
begin
    if v_id is null or length(v_id) = 0 then
        raise exception 'match id required';
    end if;
    -- A club match: the club's owner or an admin starts it, and the club's
    -- owner owns it, whoever started it.
    if v_club is not null then
        if v_owner is null or coalesce(public.club_role(v_club), '') not in ('owner', 'admin') then
            raise exception 'Only the club''s owner and admins add matches to it'
                using errcode = '42501';
        end if;
        select owner_id into v_owner from public.clubs where id = v_club;
    end if;
    -- Only the setup columns, so the table's defaults fill the rest.
    v_match := jsonb_set(p_match, '{owner_id}', coalesce(to_jsonb(v_owner), 'null'::jsonb));
    select string_agg(quote_ident(key), ', ') into v_cols
        from jsonb_object_keys(v_match) as key
        where key = any (array[
            'id', 'owner_id', 'sport_family', 'sport_preset', 'config',
            'overlay_theme_id', 'colors', 'is_doubles',
            'team_name_a', 'team_name_b', 'players', 'event_name',
            'court_label', 'round', 'category', 'venue', 'club_id', 'club_players'
        ]);
    execute format(
        'insert into public.matches (%s) select %s from jsonb_populate_record(null::public.matches, $1)',
        v_cols, v_cols
    ) using v_match;
    insert into public.match_keys (match_id, owner_key) values (v_id, v_key);
    return v_key;
end;
$$;

-- A name joins the club's list. The caller has checked who may add and
-- locked the club row. Returns the name's id.
create or replace function public.club_put_name(p_club_id text, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_players jsonb;
    v_name    text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
    v_id      text;
    v_chars   constant text := '0123456789abcdefghjkmnpqrstvwxyz';
begin
    if char_length(v_name) not between 1 and 40 then
        raise exception 'A name needs 1 to 40 letters' using errcode = '22023';
    end if;
    select players into v_players from public.clubs where id = p_club_id;
    if not found then
        raise exception 'This club no longer exists' using errcode = 'P0002';
    end if;
    select p->>'id' into v_id from jsonb_array_elements(v_players) as p
    where lower(btrim(p->>'name')) = lower(v_name)
      and coalesce((p->>'isRemoved')::boolean, false) = false
    limit 1;
    if v_id is not null then
        return v_id;
    end if;
    -- A removed name spelled the same comes back, results and all.
    select p->>'id' into v_id from jsonb_array_elements(v_players) as p
    where lower(btrim(p->>'name')) = lower(v_name)
      and coalesce((p->>'isRemoved')::boolean, false)
    limit 1;
    if v_id is not null then
        update public.clubs
        set players = (
            select jsonb_agg(
                case when t.p->>'id' = v_id
                     then jsonb_build_object('id', v_id, 'name', v_name)
                     else t.p end
                order by t.ord)
            from jsonb_array_elements(players) with ordinality as t(p, ord)
        )
        where id = p_club_id;
        return v_id;
    end if;
    if jsonb_array_length(v_players) >= 300 then
        raise exception 'The club is full' using errcode = '54000';
    end if;
    loop
        v_id := 'p_';
        for i in 1..10 loop
            v_id := v_id || substr(v_chars, 1 + floor(random() * 32)::int, 1);
        end loop;
        exit when not exists (
            select 1 from jsonb_array_elements(v_players) as p where p->>'id' = v_id
        );
    end loop;
    update public.clubs
    set players = players || jsonb_build_array(jsonb_build_object('id', v_id, 'name', v_name))
    where id = p_club_id;
    return v_id;
end;
$$;
revoke execute on function public.club_put_name(text, text) from public, anon, authenticated;

-- Names typed on setup or Add result join the club: the owner or an admin.
-- Only adds; renaming and removing stay with the owner's Edit. Returns the
-- club as saved.
create or replace function public.add_club_players(p_club_id text, p_names text[])
returns setof public.clubs
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_name text;
begin
    perform 1 from public.clubs where id = p_club_id for update;
    if coalesce(public.club_role(p_club_id), '') not in ('owner', 'admin') then
        raise exception 'Only the club''s owner and admins add names' using errcode = '42501';
    end if;
    foreach v_name in array coalesce(p_names, array[]::text[]) loop
        perform public.club_put_name(p_club_id, v_name);
    end loop;
    return query select * from public.clubs where id = p_club_id;
end;
$$;
revoke execute on function public.add_club_players(text, text[]) from public, anon;
grant execute on function public.add_club_players(text, text[]) to authenticated;

-- The owner makes a linked player an admin, or a player again.
create or replace function public.set_club_role(p_club_id text, p_player_id text, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_owner uuid;
    v_user  uuid;
begin
    select owner_id into v_owner from public.clubs where id = p_club_id;
    if v_owner is null or v_owner is distinct from auth.uid() then
        raise exception 'Only the club''s owner sets roles' using errcode = '42501';
    end if;
    if p_role is null or p_role not in ('player', 'admin') then
        raise exception 'A role is player or admin' using errcode = '22023';
    end if;
    select user_id into v_user from public.club_members
    where club_id = p_club_id and player_id = p_player_id;
    if not found then
        raise exception 'That name isn''t linked to an account' using errcode = 'P0002';
    end if;
    if v_user = v_owner then
        raise exception 'You own the club' using errcode = '22023';
    end if;
    update public.club_members set role = p_role
    where club_id = p_club_id and player_id = p_player_id;
end;
$$;
revoke execute on function public.set_club_role(text, text, text) from public, anon;
grant execute on function public.set_club_role(text, text, text) to authenticated;

-- Joining with a new name, as before, adding the name through club_put_name.
create or replace function public.join_club_as_new(p_club_id text, p_key text, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_club  public.clubs;
    v_name  text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
    v_id    text;
begin
    if auth.uid() is null then
        raise exception 'Sign in to join the club' using errcode = '42501';
    end if;
    select * into v_club from public.clubs where id = p_club_id for update;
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
    if char_length(v_name) not between 1 and 40 then
        raise exception 'Your name needs 1 to 40 letters' using errcode = '22023';
    end if;
    if v_club.owner_id is distinct from auth.uid() and exists (
        select 1 from public.club_added_names
        where club_id = p_club_id and user_id = auth.uid()
    ) then
        raise exception 'You''ve already added your name to this club. Pick it from the list, or ask the club''s owner.'
            using errcode = '42501';
    end if;
    if exists (
        select 1 from jsonb_array_elements(v_club.players) as p
        where lower(btrim(p->>'name')) = lower(v_name)
          and coalesce((p->>'isRemoved')::boolean, false) = false
    ) then
        raise exception 'There''s already a % in the club. Tap that name instead.', v_name
            using errcode = '23505';
    end if;
    v_id := public.club_put_name(p_club_id, v_name);
    if v_club.owner_id is distinct from auth.uid() then
        insert into public.club_added_names (club_id, user_id, player_id)
        values (p_club_id, auth.uid(), v_id);
    end if;
    begin
        insert into public.club_members (club_id, user_id, player_id)
        values (p_club_id, auth.uid(), v_id)
        on conflict (club_id, user_id) do update set player_id = excluded.player_id;
    exception when unique_violation then
        raise exception 'Someone has already linked that name' using errcode = '23505';
    end;
    return v_id;
end;
$$;

-- The role joins both lists, so their return types change: drop, recreate.
drop function public.get_club_members(text);
create function public.get_club_members(p_club_id text)
returns table (
    player_id text,
    display_name text,
    avatar_url text,
    is_me boolean,
    email_hint text,
    role text,
    is_owner boolean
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
           end,
           m.role,
           m.user_id = c.owner_id
    from public.club_members m
    join public.clubs c on c.id = m.club_id
    left join public.users u on u.id = m.user_id
    left join auth.users a on a.id = m.user_id
    where m.club_id = p_club_id
    order by m.created_at;
$$;
grant execute on function public.get_club_members(text) to anon, authenticated;

drop function public.get_my_memberships();
create function public.get_my_memberships()
returns table (club_id text, club_name text, sports text[], player_id text, player_name text, role text)
language sql
stable
security definer
set search_path = ''
as $$
    select c.id, c.name, c.sports, m.player_id,
           (select p->>'name' from jsonb_array_elements(c.players) as p
            where p->>'id' = m.player_id limit 1),
           m.role
    from public.club_members m
    join public.clubs c on c.id = m.club_id
    where m.user_id = auth.uid()
      and c.owner_id is distinct from auth.uid()
    order by c.updated_at desc;
$$;
revoke execute on function public.get_my_memberships() from public, anon;
grant execute on function public.get_my_memberships() to authenticated;

-- The clubs the caller can start matches in: theirs and the ones they run.
create or replace function public.get_clubs_i_run()
returns setof public.clubs
language sql
stable
security definer
set search_path = ''
as $$
    select c.* from public.clubs c
    where c.owner_id = auth.uid()
       or exists (
           select 1 from public.club_members m
           where m.club_id = c.id and m.user_id = auth.uid() and m.role = 'admin'
       )
    order by c.updated_at desc;
$$;
revoke execute on function public.get_clubs_i_run() from public, anon;
grant execute on function public.get_clubs_i_run() to authenticated;
