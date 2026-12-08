-- Match keys: the match id only lets you watch.
--
-- Every match gets two secrets, kept in public.match_keys, which no client
-- role can read (no grants, RLS on, no policies, not in the realtime
-- publication); only the SECURITY DEFINER functions below touch it.
--   * owner_key  — handed to the device that creates the match (create_match)
--                  and never leaves it. Owns the match like a signed-in owner:
--                  scores, edits, deletes, mints and resets the scorer key.
--   * scorer_key — goes in the hand-over QR (?wt=). Scores until the match
--                  ends; nothing else. Reset invalidates every copy at once.
-- A signed-in owner (matches.owner_id = auth.uid()) holds the owner role
-- without a key. Everyone else — the TV scoreboard, OBS, a spectator — reads
-- only. This replaces "anyone with the URL can score" for anonymous matches
-- and matches.write_token, which any client could read.
--
-- Not additive: drops matches.write_token and the anonymous write policies.
-- Decided 2026-12-08 with no live users; apps/app's co-scorer path stops
-- working, and apps/app is deleted before the next deploy.

create table public.match_keys (
    match_id   text primary key references public.matches(id) on delete cascade,
    owner_key  text not null,
    scorer_key text
);
alter table public.match_keys enable row level security;
revoke all on public.match_keys from public, anon, authenticated;

-- Public, not secret: bumped when the scorer key is reset, so open
-- co-scorer devices re-check theirs (they can't see the key itself).
alter table public.matches add column keys_reset_at timestamptz;

create or replace function public.new_match_key()
returns text
language sql
volatile
set search_path = ''
as $$
    -- 18 random bytes, URL-safe base64 without padding (24 chars, 144 bits).
    select replace(replace(replace(
        encode(extensions.gen_random_bytes(18), 'base64'),
        '+', '-'), '/', '_'), '=', '');
$$;
revoke execute on function public.new_match_key() from public, anon, authenticated;

-- Existing matches get an owner key nobody holds: owned ones stay with
-- their owner, anonymous ones become read-only.
insert into public.match_keys (match_id, owner_key, scorer_key)
select id, public.new_match_key(), write_token from public.matches
on conflict (match_id) do nothing;

alter table public.matches drop column write_token;

-- 'owner', 'scorer' or null: what the caller may do with this match.
create or replace function public.match_role(p_match_id text, p_key text default null)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_owner uuid;
    v_keys  public.match_keys;
begin
    select owner_id into v_owner from public.matches where id = p_match_id;
    if not found then
        return null;
    end if;
    if v_owner is not null and v_owner = auth.uid() then
        return 'owner';
    end if;
    if p_key is null or length(p_key) = 0 then
        return null;
    end if;
    select * into v_keys from public.match_keys where match_id = p_match_id;
    if v_keys.owner_key = p_key then
        return 'owner';
    end if;
    if v_keys.scorer_key = p_key then
        return 'scorer';
    end if;
    return null;
end;
$$;
grant execute on function public.match_role(text, text) to anon, authenticated;

-- Score: the owner always (corrections after the end too), a scorer until
-- the match ends.
create or replace function public.assert_can_score(p_match_id text, p_key text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
    v_role text := public.match_role(p_match_id, p_key);
begin
    if v_role = 'owner' then
        return;
    end if;
    if v_role = 'scorer' then
        if exists (select 1 from public.matches where id = p_match_id and ended_at is not null) then
            raise exception 'match has ended; scorer keys are revoked';
        end if;
        return;
    end if;
    raise exception 'not allowed to score this match' using errcode = '42501';
end;
$$;
revoke execute on function public.assert_can_score(text, text) from public, anon, authenticated;

create or replace function public.assert_owner(p_match_id text, p_key text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if public.match_role(p_match_id, p_key) is distinct from 'owner' then
        raise exception 'not the owner of this match' using errcode = '42501';
    end if;
end;
$$;
revoke execute on function public.assert_owner(text, text) from public, anon, authenticated;

-- The only way to create a match. Owned when the caller is signed in (and
-- allowed to create), anonymous otherwise; returns the owner key.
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
            'overlay_theme_id', 'scoreboard_theme_id', 'colors', 'is_doubles',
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

-- Edit the columns a match's settings own; returns the updated row.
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
            'sport_preset', 'config', 'overlay_theme_id', 'scoreboard_theme_id',
            'is_doubles', 'team_name_a', 'team_name_b', 'players', 'event_name',
            'court_label', 'round', 'category', 'venue', 'started_at', 'ended_at'
        ]);
    update public.matches m set
        (sport_preset, config, overlay_theme_id, scoreboard_theme_id,
         is_doubles, team_name_a, team_name_b, players, event_name,
         court_label, round, category, venue, started_at, ended_at)
        = (select r.sport_preset, r.config, r.overlay_theme_id, r.scoreboard_theme_id,
                  r.is_doubles, r.team_name_a, r.team_name_b, r.players, r.event_name,
                  r.court_label, r.round, r.category, r.venue, r.started_at, r.ended_at
           from jsonb_populate_record(m, v_patch) r)
        where m.id = p_match_id
        returning m.* into v_row;
    return v_row;
end;
$$;
grant execute on function public.update_match(text, jsonb, text) to anon, authenticated;

create or replace function public.delete_match(p_match_id text, p_key text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    perform public.assert_owner(p_match_id, p_key);
    delete from public.matches where id = p_match_id;
end;
$$;
grant execute on function public.delete_match(text, text) to anon, authenticated;

-- On sign-in: take the anonymous matches whose owner keys this device holds.
create or replace function public.claim_matches(p_match_ids text[], p_keys text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_count integer;
begin
    if auth.uid() is null then
        raise exception 'sign in to claim matches' using errcode = '42501';
    end if;
    update public.matches m set owner_id = auth.uid()
        from unnest(p_match_ids, p_keys) as c(match_id, owner_key)
        join public.match_keys k on k.match_id = c.match_id and k.owner_key = c.owner_key
        where m.id = c.match_id and m.owner_id is null;
    get diagnostics v_count = row_count;
    return v_count;
end;
$$;
grant execute on function public.claim_matches(text[], text[]) to authenticated;

-- The scorer key for the hand-over QR: minted on first ask, replaced on
-- reset (which also bumps keys_reset_at so open co-scorers re-check).
create or replace function public.scorer_key(p_match_id text, p_key text default null, p_reset boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_key text;
begin
    perform public.assert_owner(p_match_id, p_key);
    select scorer_key into v_key from public.match_keys where match_id = p_match_id;
    if v_key is null or p_reset then
        v_key := public.new_match_key();
        update public.match_keys set scorer_key = v_key where match_id = p_match_id;
        if p_reset then
            update public.matches set keys_reset_at = now() where id = p_match_id;
        end if;
    end if;
    return v_key;
end;
$$;
grant execute on function public.scorer_key(text, text, boolean) to anon, authenticated;

drop function if exists public.regenerate_write_token(text);

-- The event and scorer-slot writers, now checked against the keys.
create or replace function public.append_event_with_token(
    p_match_id  text,
    p_token     text,
    p_event_id  text,
    p_device_id text,
    p_ts        timestamptz,
    p_type      text,
    p_payload   jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    perform public.assert_can_score(p_match_id, p_token);
    insert into public.events (id, match_id, device_id, ts, type, payload)
    values (p_event_id, p_match_id, p_device_id, p_ts, p_type, coalesce(p_payload, '{}'::jsonb))
    on conflict (id) do nothing;
end;
$$;

create or replace function public.delete_events_with_token(
    p_match_id  text,
    p_token     text,
    p_event_ids text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    perform public.assert_can_score(p_match_id, p_token);
    delete from public.events
        where match_id = p_match_id
          and id = any(p_event_ids);
end;
$$;

create or replace function public.claim_scoring(
    p_match_id  text,
    p_device_id text,
    p_token     text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if p_device_id is null or length(p_device_id) = 0 then
        raise exception 'device id required';
    end if;
    perform public.assert_can_score(p_match_id, p_token);
    update public.matches
        set active_scorer_device_id = p_device_id,
            active_scorer_at        = now()
        where id = p_match_id
          and active_scorer_device_id is distinct from p_device_id;
end;
$$;

-- Anonymous writes go through the functions above; direct table writes are
-- the signed-in owner's alone.
drop policy if exists "matches_insert_owner"        on public.matches;
drop policy if exists "matches_insert_anon_authed"  on public.matches;
drop policy if exists "matches_insert_anon"         on public.matches;
drop policy if exists "matches_update_anon_authed"  on public.matches;
drop policy if exists "matches_update_anon"         on public.matches;
drop policy if exists "matches_delete_anon"         on public.matches;
drop policy if exists "matches_delete_anon_authed"  on public.matches;
drop policy if exists "events_insert_anon"          on public.events;
drop policy if exists "events_insert_anon_authed"   on public.events;
drop policy if exists "events_delete_anon"          on public.events;
drop policy if exists "events_delete_anon_authed"   on public.events;
