-- Starting a match offline (E1.39, #78): the device that creates a match may
-- bring the owner key itself (`owner_key` in the payload; it is not a
-- column) and keeps it before it calls. A create whose answer was lost can
-- then be sent again: the same id with the same key is the same match, and
-- the call answers with that key instead of 23505. Without one the server
-- makes the key, as apps already deployed expect.
--
-- A key a device brings is as long as the server's own (24 characters): a
-- shorter one would only weaken that device's own match.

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
