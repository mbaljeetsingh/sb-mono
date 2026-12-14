-- A club match started without a connection can have a name the club
-- doesn't have yet: the device couldn't call add_club_players, so the match
-- arrives with that name in `players` and no id for it in `club_players`.
-- create_match now adds such a name to the club itself (club_put_name: the
-- same rule, a name the club has is that player) and gives the match the id,
-- so the club's table counts the game. Matches that arrive with every id, as
-- they do with a connection, are unchanged.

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
    v_given text := nullif(p_match->>'owner_key', '');
    v_key   text;
    v_slots jsonb;
    v_slot  text;
    v_name  text;
begin
    if v_id is null or length(v_id) = 0 then
        raise exception 'match id required';
    end if;
    if v_given is not null then
        if length(v_given) < 24 then
            raise exception 'owner key too short' using errcode = '22023';
        end if;
        -- Sent before, its answer lost: the match is there, with this key.
        if exists (
            select 1 from public.match_keys where match_id = v_id and owner_key = v_given
        ) then
            return v_given;
        end if;
    end if;
    v_key := coalesce(v_given, public.new_match_key());
    -- A club match: the club's owner or an admin starts it, and the club's
    -- owner owns it, whoever started it.
    if v_club is not null then
        if v_owner is null or coalesce(public.club_role(v_club), '') not in ('owner', 'admin') then
            raise exception 'Only the club''s owner and admins add matches to it'
                using errcode = '42501';
        end if;
        select owner_id into v_owner from public.clubs where id = v_club;
        -- Every name in play on a club match is a club player. One that
        -- came without an id is added here, as add_club_players would.
        v_slots := case when jsonb_typeof(p_match->'club_players') = 'object'
                        then p_match->'club_players' else '{}'::jsonb end;
        for v_slot, v_name in
            select key, value
            from jsonb_each_text(case when jsonb_typeof(p_match->'players') = 'object'
                                      then p_match->'players' else '{}'::jsonb end)
            where key = any (array['a1', 'a2', 'b1', 'b2'])
              and btrim(value) <> ''
              and coalesce(v_slots->>key, '') = ''
            order by key
        loop
            perform 1 from public.clubs where id = v_club for update;
            begin
                v_slots := v_slots || jsonb_build_object(v_slot, public.club_put_name(v_club, v_name));
            exception when program_limit_exceeded or invalid_parameter_value then
                -- A full club, or a name it can't take: the match is kept,
                -- with that name on it alone.
                null;
            end;
        end loop;
        if v_slots <> '{}'::jsonb then
            p_match := jsonb_set(p_match, '{club_players}', v_slots);
        end if;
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
    begin
        execute format(
            'insert into public.matches (%s) select %s from jsonb_populate_record(null::public.matches, $1)',
            v_cols, v_cols
        ) using v_match;
    exception when unique_violation then
        -- The same call a moment earlier (another tab of the app): the same
        -- match. Any other use of a taken id is refused, as before.
        if v_given is not null and exists (
            select 1 from public.match_keys where match_id = v_id and owner_key = v_given
        ) then
            return v_given;
        end if;
        raise;
    end;
    insert into public.match_keys (match_id, owner_key) values (v_id, v_key);
    return v_key;
end;
$$;
