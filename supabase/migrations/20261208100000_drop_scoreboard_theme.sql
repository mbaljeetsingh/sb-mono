-- The TV scoreboard is gone (#43): the watch link is the big-screen view, with
-- one fixed board, so a match keeps a look for the OBS overlay only. The two
-- functions that list the setup columns drop the scoreboard look first.

create or replace function public.create_match(p_match jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_id    text := p_match->>'id';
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
    -- Only the setup columns, so the table's defaults fill the rest.
    v_match := jsonb_set(p_match, '{owner_id}', coalesce(to_jsonb(v_owner), 'null'::jsonb));
    select string_agg(quote_ident(key), ', ') into v_cols
        from jsonb_object_keys(v_match) as key
        where key = any (array[
            'id', 'owner_id', 'sport_family', 'sport_preset', 'config',
            'overlay_theme_id', 'colors', 'is_doubles',
            'team_name_a', 'team_name_b', 'players', 'event_name',
            'court_label', 'round', 'category', 'venue'
        ]);
    execute format(
        'insert into public.matches (%s) select %s from jsonb_populate_record(null::public.matches, $1)',
        v_cols, v_cols
    ) using v_match;
    insert into public.match_keys (match_id, owner_key) values (v_id, v_key);
    return v_key;
end;
$$;
grant execute on function public.create_match(jsonb) to anon, authenticated;

create or replace function public.update_match(p_match_id text, p_patch jsonb, p_key text default null)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_patch jsonb;
    v_row   public.matches;
begin
    perform public.assert_owner(p_match_id, p_key);
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into v_patch
        from jsonb_each(coalesce(p_patch, '{}'::jsonb))
        where key = any (array[
            'sport_preset', 'config', 'overlay_theme_id',
            'is_doubles', 'team_name_a', 'team_name_b', 'players', 'event_name',
            'court_label', 'round', 'category', 'venue', 'started_at', 'ended_at'
        ]);
    update public.matches m set
        (sport_preset, config, overlay_theme_id,
         is_doubles, team_name_a, team_name_b, players, event_name,
         court_label, round, category, venue, started_at, ended_at)
        = (select r.sport_preset, r.config, r.overlay_theme_id,
                  r.is_doubles, r.team_name_a, r.team_name_b, r.players, r.event_name,
                  r.court_label, r.round, r.category, r.venue, r.started_at, r.ended_at
           from jsonb_populate_record(m, v_patch) r)
        where m.id = p_match_id
        returning m.* into v_row;
    return v_row;
end;
$$;
grant execute on function public.update_match(text, jsonb, text) to anon, authenticated;

alter table public.matches drop column scoreboard_theme_id;
