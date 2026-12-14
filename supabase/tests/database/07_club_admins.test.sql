-- Club admins (#67): roles per club, admins run club matches, the owner
-- alone sets roles. Runs inside one transaction that is rolled back.
-- Run with `pnpm test:db` from the repo root (local stack up).
begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(60);

insert into auth.users (id, email, aud, role) values
    ('aaaaaaaa-0000-4000-8000-0000000000e1', 'owner-admins@pgtap.test',    'authenticated', 'authenticated'),
    ('bbbbbbbb-0000-4000-8000-0000000000e2', 'raj-admins@pgtap.test',      'authenticated', 'authenticated'),
    ('cccccccc-0000-4000-8000-0000000000e3', 'amit-admins@pgtap.test',    'authenticated', 'authenticated'),
    ('dddddddd-0000-4000-8000-0000000000e4', 'stranger-admins@pgtap.test', 'authenticated', 'authenticated');

select ok(not has_function_privilege('anon', 'public.set_club_role(text, text, text)', 'execute'), 'anon cannot set roles');
select ok(not has_function_privilege('anon', 'public.add_club_players(text, text[])', 'execute'), 'anon cannot add names');
select ok(not has_function_privilege('authenticated', 'public.club_put_name(text, text)', 'execute'), 'nobody calls the name helper directly');

-- The owner's club; Raj and Amit have linked their names, the owner too.
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated","user_role":"free"}';
insert into public.clubs (id, owner_id, name, sports, players)
values ('pgtap-admins', auth.uid(), 'Riverside', '{badminton}',
        '[{"id":"p_raj","name":"Raj"},{"id":"p_amit","name":"Amit"},{"id":"p_own","name":"Owner"},{"id":"p_old","name":"Old","isRemoved":true}]');
reset role;
insert into public.club_members (club_id, user_id, player_id) values
    ('pgtap-admins', 'bbbbbbbb-0000-4000-8000-0000000000e2', 'p_raj'),
    ('pgtap-admins', 'cccccccc-0000-4000-8000-0000000000e3', 'p_amit'),
    ('pgtap-admins', 'aaaaaaaa-0000-4000-8000-0000000000e1', 'p_own');
create temp table keys (name text primary key, value text);
grant all on keys to authenticated;

-- ── Roles ────────────────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated","user_role":"free"}';
select is(public.club_role('pgtap-admins'), 'owner', 'the owner''s role is owner');
select throws_ok($$select public.set_club_role('pgtap-admins', 'p_nobody', 'admin')$$, 'P0002', null, 'only a linked name gets a role');
select throws_ok($$select public.set_club_role('pgtap-admins', 'p_raj', 'boss')$$, '22023', null, 'a role is player or admin');
select throws_ok($$select public.set_club_role('pgtap-admins', 'p_own', 'admin')$$, '22023', null, 'the owner''s own name takes no role');
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated","user_role":"free"}';
select is(public.club_role('pgtap-admins'), 'player', 'a linked player''s role is player');
select throws_ok($$select public.set_club_role('pgtap-admins', 'p_raj', 'admin')$$, '42501', null, 'a player cannot make themselves an admin');
select throws_ok($$select public.create_match('{"id":"pgtap-adm-m0","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-admins"}'::jsonb)$$,
    '42501', null, 'a player cannot start a club match');
select throws_ok($$select public.add_club_players('pgtap-admins', array['Neha'])$$, '42501', null, 'a player cannot add names');
set local request.jwt.claims to '{"sub":"dddddddd-0000-4000-8000-0000000000e4","role":"authenticated","user_role":"free"}';
select is(public.club_role('pgtap-admins'), null, 'someone with no link has no role');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated","user_role":"free"}';
select lives_ok($$select public.set_club_role('pgtap-admins', 'p_raj', 'admin')$$, 'the owner makes Raj an admin');
select is((select role from public.get_club_members('pgtap-admins') where player_id = 'p_raj'), 'admin', 'the members list shows the role');
select is((select is_owner from public.get_club_members('pgtap-admins') where player_id = 'p_own'), true, 'and which name is the owner''s');

-- ── An admin runs a club match ───────────────────────────────────────────
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated","user_role":"free"}';
select is(public.club_role('pgtap-admins'), 'admin', 'Raj is an admin now');
select throws_ok($$select public.set_club_role('pgtap-admins', 'p_amit', 'admin')$$, '42501', null, 'an admin cannot set roles');
insert into keys values ('raj_owner_key',
    public.create_match('{"id":"pgtap-adm-m1","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-admins","club_players":{"a1":"p_raj","b1":"p_amit"}}'::jsonb));
select is((select owner_id from public.matches where id = 'pgtap-adm-m1'), 'aaaaaaaa-0000-4000-8000-0000000000e1'::uuid, 'an admin''s club match is owned by the club''s owner');
select is(public.match_role('pgtap-adm-m1', null), 'owner', 'the admin is the match''s owner without a key');
select lives_ok($$select public.append_event_with_token('pgtap-adm-m1', '', 'ev-adm-1', 'dev-admin', now(), 'point.won', '{"side":"A"}'::jsonb)$$, 'the admin scores a point');
select lives_ok($$select public.update_match('pgtap-adm-m1', '{"court_label":"Court 2"}'::jsonb)$$, 'the admin changes the match');
insert into keys values ('scorer', public.scorer_key('pgtap-adm-m1'));
select isnt((select value from keys where name = 'scorer'), null, 'the admin makes the hand-over link');
select lives_ok($$select public.delete_events_with_token('pgtap-adm-m1', '', array['ev-adm-1'])$$, 'the admin undoes a point');
select is((select count(*)::int from public.events where match_id = 'pgtap-adm-m1'), 0, 'the point is gone');
select lives_ok($$select public.append_event_with_token('pgtap-adm-m1', '', 'ev-adm-2', 'dev-admin', now(), 'point.won', '{"side":"A"}'::jsonb)$$, 'the admin scores again');
select is((select count(*)::int from public.get_clubs_i_run() where id = 'pgtap-admins'), 1, 'the club is among the clubs Raj runs');
select is((select role from public.get_my_memberships() where club_id = 'pgtap-admins'), 'admin', 'Raj''s clubs list says admin');

-- ── An admin adds names, nothing more ────────────────────────────────────
select is((select count(*)::int from public.add_club_players('pgtap-admins', array['Neha', '  raj ', 'old'])), 1, 'the admin adds names');
select is((select count(*)::int from public.get_club('pgtap-admins') c, jsonb_array_elements(c.players) p where p->>'name' = 'Neha'), 1, 'a new name joins the list');
select is((select count(*)::int from public.get_club('pgtap-admins') c, jsonb_array_elements(c.players) p where lower(p->>'name') = 'raj'), 1, 'a name already there is not added twice');
select is((select p->>'id' from public.get_club('pgtap-admins') c, jsonb_array_elements(c.players) p where p->>'name' = 'old' and not coalesce((p->>'isRemoved')::boolean, false)), 'p_old', 'a removed name spelled the same comes back');
with u as (update public.clubs set name = 'Taken over' where id = 'pgtap-admins' returning 1)
select is(count(*)::int, 0, 'an admin cannot change the club itself') from u;
select throws_ok($$select public.club_join_key('pgtap-admins')$$, '42501', null, 'an admin cannot read the invite key');
select throws_ok($$select public.unlink_club_player('pgtap-admins', 'p_amit')$$, '42501', null, 'an admin cannot unlink others');

-- ── A match started offline brings a name the club lacks ─────────────────
select lives_ok($$select public.create_match('{"id":"pgtap-adm-m3","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-admins","players":{"a1":"Raj","a2":"","b1":"Guest New","b2":""},"club_players":{"a1":"p_raj"}}'::jsonb)$$,
    'an admin''s match arrives with a name the club does not have');
select is((select club_players->>'b1' from public.matches where id = 'pgtap-adm-m3'),
    (select p->>'id' from public.get_club('pgtap-admins') c, jsonb_array_elements(c.players) p where p->>'name' = 'Guest New'),
    'the name joins the club and the match gets its id');
select is((select club_players->>'a1' from public.matches where id = 'pgtap-adm-m3'), 'p_raj', 'an id the match came with is kept');
select lives_ok($$select public.create_match('{"id":"pgtap-adm-m4","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-admins","players":{"a1":"AMIT","a2":"","b1":"guest  new","b2":""}}'::jsonb)$$,
    'the next match spells the names differently');
select is((select club_players->>'a1' from public.matches where id = 'pgtap-adm-m4'), 'p_amit', 'a name the club has is that player');
select is((select count(*)::int from public.get_club('pgtap-admins') c, jsonb_array_elements(c.players) p where lower(p->>'name') = 'guest new'), 1,
    'and is not added twice');
-- A full club: the match is kept, the name stays on it alone.
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated","user_role":"free"}';
insert into public.clubs (id, owner_id, name, sports, players)
select 'pgtap-full', auth.uid(), 'Full house', '{badminton}',
       jsonb_agg(jsonb_build_object('id', 'p_' || n, 'name', 'Player ' || n))
from generate_series(1, 300) as n;
select lives_ok($$select public.create_match('{"id":"pgtap-full-m1","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-full","players":{"a1":"Player 1","a2":"","b1":"One Too Many","b2":""},"club_players":{"a1":"p_1"}}'::jsonb)$$,
    'a match for a full club is still saved');
select is((select club_players from public.matches where id = 'pgtap-full-m1'), '{"a1":"p_1"}'::jsonb, 'without an id for the name the club could not take');
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated","user_role":"free"}';

-- ── A player can do none of it ───────────────────────────────────────────
set local request.jwt.claims to '{"sub":"cccccccc-0000-4000-8000-0000000000e3","role":"authenticated","user_role":"free"}';
select is(public.match_role('pgtap-adm-m1', null), null, 'a player is not the match''s owner');
select throws_ok($$select public.append_event_with_token('pgtap-adm-m1', '', 'ev-amit', 'dev-admin', now(), 'point.won', '{"side":"A"}'::jsonb)$$, '42501', null, 'a player cannot score a club match');
select throws_ok($$select public.update_match('pgtap-adm-m1', '{"court_label":"x"}'::jsonb)$$, '42501', null, 'a player cannot change it');
select throws_ok($$select public.delete_match('pgtap-adm-m1')$$, '42501', null, 'a player cannot delete it');
select is((select count(*)::int from public.get_clubs_i_run()), 0, 'a player runs no clubs');

-- ── The scorer key still hands one match over ────────────────────────────
set local request.jwt.claims to '{"sub":"dddddddd-0000-4000-8000-0000000000e4","role":"authenticated","user_role":"free"}';
select is(public.match_role('pgtap-adm-m1', (select value from keys where name = 'scorer')), 'scorer', 'the hand-over link still scores');

-- ── The owner takes the role away ────────────────────────────────────────
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated","user_role":"free"}';
select lives_ok($$select public.set_club_role('pgtap-admins', 'p_raj', 'player')$$, 'the owner makes Raj a player again');
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated","user_role":"free"}';
select is(public.match_role('pgtap-adm-m1', (select value from keys where name = 'raj_owner_key')), null, 'the owner key from his phone grants nothing on a club match');
select throws_ok($$select public.append_event_with_token('pgtap-adm-m1', (select value from keys where name = 'raj_owner_key'), 'ev-adm-3', 'dev-admin', now(), 'point.won', '{"side":"A"}'::jsonb)$$, '42501', null, 'he cannot score, even with that key');
select throws_ok($$select public.update_match('pgtap-adm-m1', '{"court_label":"x"}'::jsonb, (select value from keys where name = 'raj_owner_key'))$$, '42501', null, 'or change the match');
select throws_ok($$select public.delete_match('pgtap-adm-m1', (select value from keys where name = 'raj_owner_key'))$$, '42501', null, 'or delete it');
select throws_ok($$select public.scorer_key('pgtap-adm-m1', (select value from keys where name = 'raj_owner_key'))$$, '42501', null, 'or read the hand-over link');
select is((select count(*)::int from public.get_clubs_i_run()), 0, 'the club leaves the clubs he runs');

-- ── An admin deletes a result; unlinking ends the role ───────────────────
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000e1","role":"authenticated","user_role":"free"}';
select lives_ok($$select public.set_club_role('pgtap-admins', 'p_raj', 'admin')$$, 'Raj is an admin again');
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-0000000000e2","role":"authenticated","user_role":"free"}';
select lives_ok($$select public.delete_match('pgtap-adm-m1')$$, 'an admin deletes a club match');
select lives_ok($$select public.unlink_club_player('pgtap-admins', 'p_raj')$$, 'Raj unlinks himself');
select is(public.club_role('pgtap-admins'), null, 'and his role goes with the link');
select throws_ok($$select public.create_match('{"id":"pgtap-adm-m2","sport_family":"racquet","sport_preset":"badminton-21","club_id":"pgtap-admins"}'::jsonb)$$,
    '42501', null, 'so he cannot start club matches');

select * from finish();
rollback;
