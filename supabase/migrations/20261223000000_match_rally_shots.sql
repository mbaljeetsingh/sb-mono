-- About how many shots each rally of a match had, counted in its video: by the
-- id of the point it made ({"<event id>": 9}). Null until a video is counted.
-- The video itself never leaves the device it's on.
alter table public.matches add column rally_shots jsonb;

-- Counted days later, maybe, and the match wasn't played again: the counts alone
-- leave it where it is in the lists sorted by updated_at.
drop trigger if exists matches_bump_updated_at on public.matches;
create trigger matches_bump_updated_at
    before update on public.matches
    for each row
    when (
        old.rally_shots is not distinct from new.rally_shots
        or to_jsonb(old) - 'rally_shots' <> to_jsonb(new) - 'rally_shots'
    )
    execute function public.matches_bump_updated_at();

-- As before, and the owner may set rally_shots. Only the counts given change,
-- and null takes one away: two devices with different videos of a match keep
-- each other's.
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
            'court_label', 'round', 'category', 'venue', 'started_at', 'ended_at',
            'rally_shots'
        ]);
    update public.matches m set
        (sport_preset, config, overlay_theme_id,
         is_doubles, team_name_a, team_name_b, players, event_name,
         court_label, round, category, venue, started_at, ended_at, rally_shots)
        = (select r.sport_preset, r.config, r.overlay_theme_id,
                  r.is_doubles, r.team_name_a, r.team_name_b, r.players, r.event_name,
                  r.court_label, r.round, r.category, r.venue, r.started_at, r.ended_at,
                  jsonb_strip_nulls(coalesce(m.rally_shots, '{}') || r.rally_shots)
           from jsonb_populate_record(m, v_patch) r)
        where m.id = p_match_id
        returning m.* into v_row;
    return v_row;
end;
$$;
