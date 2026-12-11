-- Clubs (#41): owner-only rows, read one by id, and matches joining only
-- their owner's clubs. Runs inside one transaction that is rolled back.
-- Run with `pnpm exec supabase test db` from the repo root (local stack up).
begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(25);

insert into auth.users (id, email, aud, role) values
    ('aaaaaaaa-0000-4000-8000-0000000000c1', 'alice-club@pgtap.test', 'authenticated', 'authenticated'),
    ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bob-club@pgtap.test',   'authenticated', 'authenticated');

select table_privs_are('public', 'clubs', 'anon', array[]::text[], 'anon has no privileges on clubs');
select ok(has_function_privilege('anon', 'public.get_club(text)', 'execute'), 'anon can read a club by id');

-- ── Alice creates a club and a match in it ─────────────────────────────────
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000c1","role":"authenticated","user_role":"free"}';

select lives_ok(
    $$insert into public.clubs (id, owner_id, name, sports, players)
      values ('pgtap-club-alice', auth.uid(), 'Riverside', '{badminton,pickleball}', '[{"id":"p1","name":"Raj"}]')$$,
    'the signed-in user creates a club');
select throws_ok(
    $$insert into public.clubs (id, owner_id, name, sports)
      values ('pgtap-club-forged', 'bbbbbbbb-0000-4000-8000-0000000000c2', 'Forged', '{badminton}')$$,
    '42501', null, 'a club cannot be created for someone else');
select throws_ok(
    $$insert into public.clubs (id, owner_id, name, sports, players)
      values ('pgtap-club-bad', auth.uid(), 'Bad', '{badminton}', '{"a":1}')$$,
    '23514', null, 'players must be a list');
select throws_ok(
    $$insert into public.clubs (id, owner_id, name, sports)
      values ('pgtap-club-nosport', auth.uid(), 'None', '{}')$$,
    '23514', null, 'a club plays at least one sport');
select throws_ok(
    $$insert into public.clubs (id, owner_id, name, sports)
      values ('pgtap-club-cricket', auth.uid(), 'Cricket', '{badminton,cricket}')$$,
    '23514', null, 'a club plays only sports the app scores');
select isnt(
    public.create_match('{"id":"pgtap-club-m1","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-club-alice","club_players":{"a1":"p1"}}'::jsonb),
    null, 'the owner creates a match in their club');
select is((select club_id from public.matches where id = 'pgtap-club-m1'), 'pgtap-club-alice',
    'create_match keeps club_id');
select is((select club_players->>'a1' from public.matches where id = 'pgtap-club-m1'), 'p1',
    'create_match keeps club_players');

-- ── Bob ────────────────────────────────────────────────────────────────────
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-0000000000c2","role":"authenticated","user_role":"free"}';

select is((select count(*)::int from public.clubs where id = 'pgtap-club-alice'), 0,
    'another user cannot read the club rows');
select is((select count(*)::int from public.get_club('pgtap-club-alice')), 1,
    'anyone with the id reads the club through get_club');
with u as (update public.clubs set name = 'hijack' where id = 'pgtap-club-alice' returning 1)
select is(count(*)::int, 0, 'another user cannot rename the club') from u;
with d as (delete from public.clubs where id = 'pgtap-club-alice' returning 1)
select is(count(*)::int, 0, 'another user cannot delete the club') from d;
select throws_ok(
    $$select public.create_match('{"id":"pgtap-club-m2","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-club-alice"}'::jsonb)$$,
    '42501', null, 'a match cannot join someone else''s club');
select isnt(
    public.create_match('{"id":"pgtap-club-m3","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb),
    null, 'bob creates his own match');
select throws_ok(
    $$update public.matches set club_id = 'pgtap-club-alice' where id = 'pgtap-club-m3'$$,
    '42501', null, 'an owner cannot move their match into someone else''s club');

-- ── Anonymous ──────────────────────────────────────────────────────────────
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select throws_ok(
    $$select public.create_match('{"id":"pgtap-club-m4","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-club-alice"}'::jsonb)$$,
    '42501', null, 'an anonymous match cannot join a club');
select is((select name from public.get_club('pgtap-club-alice')), 'Riverside', 'anon reads the club by id');

-- ── Deleting the club takes its matches ────────────────────────────────────
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000c1","role":"authenticated","user_role":"free"}';
with d as (delete from public.clubs where id = 'pgtap-club-alice' returning 1)
select is(count(*)::int, 1, 'the owner deletes the club') from d;
select is((select count(*)::int from public.matches where id = 'pgtap-club-m1'), 0,
    'the club''s matches go with it');

-- ── The owner's account going clears owner_id on the way out ─────────────
-- (deleting auth.users sets owner_id null while the club cascade deletes the
-- match; the trigger must let that through)
select lives_ok(
    $$insert into public.clubs (id, owner_id, name, sports) values ('pgtap-club-gone', auth.uid(), 'Gone', '{badminton}')$$,
    'the owner creates another club');
select isnt(
    public.create_match('{"id":"pgtap-club-m5","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-club-gone"}'::jsonb),
    null, 'with a match in it');
reset role;
select lives_ok(
    $$update public.matches set owner_id = null where id = 'pgtap-club-m5'$$,
    'clearing the owner (account deletion) passes the club check');

-- An older app build still sends the dropped scoreboard look: ignored.
select lives_ok(
    $$select public.create_match('{"id":"pgtap-club-old","sport_family":"racquet","sport_preset":"badminton-21","scoreboard_theme_id":"classic"}'::jsonb)$$,
    'create_match ignores a column that no longer exists');

select * from finish();
rollback;
