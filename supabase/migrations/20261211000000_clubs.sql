-- Clubs (#41): a group that plays together keeps one list of players, every
-- result and a table. v1 is owner-only: the signed-in owner adds names,
-- results and matches; everyone else views through the club link.
--
-- * clubs: the owner's row, with the player list as jsonb
--   ([{ "id": "p_…", "name": "Raj", "removed": true? }]). Ids keep a rename or
--   two people with the same name from breaking the table.
-- * Reads: only the owner reads the table. Everyone else gets one club by id
--   through get_club(). The id isn't secret, though: it is on the club's
--   matches, which anyone can read (matches_read_by_id), so a club link is
--   as public as a match link.
-- * matches.club_id: the club a match belongs to. Club matches are owned by
--   the club's owner (they are ordinary owned matches), so the anonymous
--   retention sweep never deletes them; they go with their club.
-- * matches.club_players: the club player id in each slot ({ a1, a2, b1, b2 }),
--   so the table follows players, not the names typed on the match.

create table public.clubs (
    id            text primary key,                       -- ULID, the club link's id
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now(),
    owner_id      uuid not null references auth.users(id) on delete cascade,
    name          text not null check (char_length(btrim(name)) between 1 and 60),
    -- The sports the club plays (one or more); each match keeps its own format.
    sports        text[] not null default array['badminton']
                  check (cardinality(sports) between 1 and 6
                         and sports <@ array['badminton', 'table-tennis', 'tennis', 'pickleball', 'padel', 'squash']),
    players       jsonb not null default '[]'::jsonb
                  check (jsonb_typeof(players) = 'array' and jsonb_array_length(players) <= 300)
);

create index clubs_owner_id_idx on public.clubs (owner_id);

drop trigger if exists clubs_bump_updated_at on public.clubs;
create trigger clubs_bump_updated_at
    before update on public.clubs
    for each row execute function public.matches_bump_updated_at();

alter table public.clubs enable row level security;

create policy "clubs_select_owner" on public.clubs
    for select to authenticated
    using (owner_id = auth.uid());
create policy "clubs_insert_owner" on public.clubs
    for insert to authenticated
    with check (owner_id = auth.uid() and (select public.authorize('match.create')));
create policy "clubs_update_owner" on public.clubs
    for update to authenticated
    using (owner_id = auth.uid())
    with check (owner_id = auth.uid());
create policy "clubs_delete_owner" on public.clubs
    for delete to authenticated
    using (owner_id = auth.uid());

-- The default privileges grant anon writes on new tables; clubs need none.
revoke all on public.clubs from anon, public;
grant select, insert, update, delete on public.clubs to authenticated, service_role;

-- One club by id, for the club link.
create or replace function public.get_club(p_club_id text)
returns setof public.clubs
language sql
stable
security definer
set search_path = ''
as $$
    select * from public.clubs where id = p_club_id;
$$;
grant execute on function public.get_club(text) to anon, authenticated;

alter table public.matches
    add column club_id text references public.clubs(id) on delete cascade,
    add column club_players jsonb;

create index matches_club_id_idx on public.matches (club_id, updated_at desc)
    where club_id is not null;

-- A match joins only a club its owner owns: create_match runs as the
-- definer and the owner may update their rows directly, so the check sits
-- under both. An anonymous match (owner_id null) can never join a club.
create or replace function public.matches_check_club()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    -- The owner's account going: ON DELETE SET NULL clears owner_id while
    -- the club, and this match with it, is deleted in the same statement.
    if tg_op = 'UPDATE' and new.owner_id is null and old.owner_id is not null then
        return new;
    end if;
    if new.club_id is not null and not exists (
        select 1 from public.clubs c
        where c.id = new.club_id and c.owner_id = new.owner_id
    ) then
        raise exception 'a match can only join a club its owner owns' using errcode = '42501';
    end if;
    return new;
end;
$$;
revoke execute on function public.matches_check_club() from public, anon, authenticated;

drop trigger if exists matches_check_club on public.matches;
create trigger matches_check_club
    before insert or update of club_id, owner_id on public.matches
    for each row execute function public.matches_check_club();

-- create_match: as before, plus the two club columns.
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
grant execute on function public.create_match(jsonb) to anon, authenticated;
