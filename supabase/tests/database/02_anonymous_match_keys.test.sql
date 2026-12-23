-- Anonymous matches: owner key and scorer key gate every write (ARCHITECTURE §4.4).
-- Runs inside one transaction that is rolled back: nothing here persists.
-- Run with `pnpm exec supabase test db` from the repo root (local stack up).
begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(70);

-- ── Create, as an anonymous client ─────────────────────────────────────────
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

-- A forged owner_id (a uuid no user has) must be dropped, not stored.
select isnt(
    set_config('t.owner_a', public.create_match(
        '{"id":"pgtap-anon-a","sport_family":"racquet","sport_preset":"badminton-21","owner_id":"ffffffff-0000-4000-8000-00000000000f"}'::jsonb), true),
    null, 'anon create_match returns an owner key');
select is(length(current_setting('t.owner_a')), 24, 'the owner key is 24 url-safe chars (144 bits)');
select isnt(
    set_config('t.owner_b', public.create_match(
        '{"id":"pgtap-anon-b","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb), true),
    null, 'a second match gets its own key');
select isnt(current_setting('t.owner_a'), current_setting('t.owner_b'), 'two matches never share a key');
select is((select owner_id from public.matches where id = 'pgtap-anon-a'), null,
    'create_match ignores a client-supplied owner_id for anon');
select throws_ok(
    $$select public.create_match('{"id":"pgtap-anon-a","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb)$$,
    '23505', null, 'create_match cannot take over an existing match id (no second owner key)');

-- ── A device may bring the owner key, and send the same call again ────────
select is(
    public.create_match('{"id":"pgtap-anon-c","sport_family":"racquet","sport_preset":"badminton-21","owner_key":"device-key-0123456789abcd"}'::jsonb),
    'device-key-0123456789abcd', 'create_match keeps the owner key the device brings');
select is(public.match_role('pgtap-anon-c', 'device-key-0123456789abcd'), 'owner', 'the device''s key gives the owner role');
select is(
    public.create_match('{"id":"pgtap-anon-c","sport_family":"racquet","sport_preset":"badminton-21","owner_key":"device-key-0123456789abcd"}'::jsonb),
    'device-key-0123456789abcd', 'the same id and key again is the same match (an answer lost, the call sent again)');
select is((select count(*)::int from public.matches where id = 'pgtap-anon-c'), 1, 'sent twice, created once');
select throws_ok(
    $$select public.create_match('{"id":"pgtap-anon-c","sport_family":"racquet","sport_preset":"badminton-21","owner_key":"another-key-0123456789abc"}'::jsonb)$$,
    '23505', null, 'the same id with another key is refused');
select throws_ok(
    $$select public.create_match('{"id":"pgtap-anon-d","sport_family":"racquet","sport_preset":"badminton-21","owner_key":"short"}'::jsonb)$$,
    '22023', null, 'an owner key shorter than the server''s own is refused');

-- ── match_role ─────────────────────────────────────────────────────────────
select is(public.match_role('pgtap-anon-a', current_setting('t.owner_a')), 'owner', 'the owner key gives the owner role');
select is(public.match_role('pgtap-anon-a'), null, 'no key gives no role (watch only)');
select is(public.match_role('pgtap-anon-a', ''), null, 'an empty key gives no role');
select is(public.match_role('pgtap-anon-a', current_setting('t.owner_b')), null, 'another match''s key gives no role');
select is(public.match_role('pgtap-missing', current_setting('t.owner_a')), null, 'an unknown match gives no role');

-- ── Direct table writes are closed to anon ────────────────────────────────
select throws_ok(
    $$insert into public.matches (id, sport_family, sport_preset) values ('pgtap-anon-direct', 'racquet', 'badminton-21')$$,
    '42501', null, 'anon cannot insert a match directly');
with u as (update public.matches set team_name_a = 'hijack' where id = 'pgtap-anon-a' returning 1)
select is(count(*)::int, 0, 'anon cannot update an anonymous match directly') from u;
with d as (delete from public.matches where id = 'pgtap-anon-a' returning 1)
select is(count(*)::int, 0, 'anon cannot delete an anonymous match directly') from d;
select throws_ok(
    $$insert into public.events (id, match_id, device_id, ts, type) values ('pgtap-ev-direct', 'pgtap-anon-a', 'dev', now(), 'point')$$,
    '42501', null, 'anon cannot insert an event directly');
select throws_ok($$select * from public.match_keys$$, '42501', null, 'anon cannot read match_keys');

-- ── update_match: owner key only ──────────────────────────────────────────
select throws_ok($$select public.update_match('pgtap-anon-a', '{"team_name_a":"x"}'::jsonb)$$,
    '42501', null, 'update_match without a key is refused');
select throws_ok($$select public.update_match('pgtap-anon-a', '{"team_name_a":"x"}'::jsonb, current_setting('t.owner_b'))$$,
    '42501', null, 'update_match with another match''s key is refused');
select is(
    (public.update_match('pgtap-anon-a',
        '{"team_name_a":"Lions","owner_id":"ffffffff-0000-4000-8000-00000000000f","active_scorer_device_id":"forged","keys_reset_at":"2000-01-01T00:00:00Z"}'::jsonb,
        current_setting('t.owner_a'))).team_name_a,
    'Lions', 'update_match with the owner key edits the match');
select ok(
    (select owner_id is null and active_scorer_device_id is null and keys_reset_at is null
       from public.matches where id = 'pgtap-anon-a'),
    'update_match ignores owner_id, active_scorer_device_id and keys_reset_at in the patch');
select is(
    (public.update_match('pgtap-anon-a', '{"rally_shots":{"ev1":9}}'::jsonb, current_setting('t.owner_a'))).rally_shots,
    '{"ev1":9}'::jsonb, 'update_match keeps how many shots the rallies had');
select is(
    (public.update_match('pgtap-anon-a', '{"team_name_a":"Lions"}'::jsonb, current_setting('t.owner_a'))).rally_shots,
    '{"ev1":9}'::jsonb, 'and another edit leaves them');
select is(
    (public.update_match('pgtap-anon-a', '{"rally_shots":{"ev1":null,"ev2":4,"ev3":6}}'::jsonb, current_setting('t.owner_a'))).rally_shots,
    '{"ev2":4,"ev3":6}'::jsonb, 'null takes a rally''s shots away');
select is(
    (public.update_match('pgtap-anon-a', '{"rally_shots":{"ev1":3}}'::jsonb, current_setting('t.owner_a'))).rally_shots,
    '{"ev1":3,"ev2":4,"ev3":6}'::jsonb, 'and the shots of rallies not given stay');

-- ── scorer_key: minted by the owner, scores and nothing else ──────────────
select throws_ok($$select public.scorer_key('pgtap-anon-a')$$, '42501', null, 'scorer_key without a key is refused');
select isnt(
    set_config('t.scorer_a', public.scorer_key('pgtap-anon-a', current_setting('t.owner_a')), true),
    null, 'the owner key mints a scorer key');
select is(public.scorer_key('pgtap-anon-a', current_setting('t.owner_a')), current_setting('t.scorer_a'),
    'asking again without reset returns the same scorer key');
select isnt(current_setting('t.scorer_a'), current_setting('t.owner_a'), 'the scorer key differs from the owner key');
select is(public.match_role('pgtap-anon-a', current_setting('t.scorer_a')), 'scorer', 'the scorer key gives the scorer role');
select throws_ok($$select public.update_match('pgtap-anon-a', '{"team_name_a":"x"}'::jsonb, current_setting('t.scorer_a'))$$,
    '42501', null, 'the scorer key cannot edit the match');
select throws_ok($$select public.delete_match('pgtap-anon-a', current_setting('t.scorer_a'))$$,
    '42501', null, 'the scorer key cannot delete the match');
select throws_ok($$select public.scorer_key('pgtap-anon-a', current_setting('t.scorer_a'), true)$$,
    '42501', null, 'the scorer key cannot reset or mint scorer keys');

-- ── Event RPCs ────────────────────────────────────────────────────────────
select lives_ok(
    $$select public.append_event_with_token('pgtap-anon-a', current_setting('t.owner_a'), 'pgtap-ev-a1', 'dev-owner', now(), 'point', '{"side":"a"}')$$,
    'the owner key appends an event');
select lives_ok(
    $$select public.append_event_with_token('pgtap-anon-a', current_setting('t.scorer_a'), 'pgtap-ev-a2', 'dev-scorer', now(), 'point', '{"side":"b"}')$$,
    'the scorer key appends an event');
select throws_ok(
    $$select public.append_event_with_token('pgtap-anon-a', null, 'pgtap-ev-x', 'dev', now(), 'point', '{}')$$,
    '42501', null, 'append without a key is refused');
select throws_ok(
    $$select public.append_event_with_token('pgtap-anon-a', current_setting('t.owner_b'), 'pgtap-ev-x', 'dev', now(), 'point', '{}')$$,
    '42501', null, 'append with another match''s key is refused');
select lives_ok(
    $$select public.append_event_with_token('pgtap-anon-a', current_setting('t.scorer_a'), 'pgtap-ev-a2', 'dev-scorer', now(), 'point', '{"side":"b"}')$$,
    're-sending an event id is accepted (retry-safe)');
select is((select count(*)::int from public.events where match_id = 'pgtap-anon-a'), 2,
    'match A holds exactly the two appended events');
select is((select active_scorer_device_id from public.matches where id = 'pgtap-anon-a'), 'dev-scorer',
    'the last writing device becomes the active scorer');

-- A key for one match can't reach another match's events.
select lives_ok(
    $$select public.append_event_with_token('pgtap-anon-b', current_setting('t.owner_b'), 'pgtap-ev-b1', 'dev-b', now(), 'point', '{}')$$,
    'match B''s owner appends to match B');
select lives_ok(
    $$select public.delete_events_with_token('pgtap-anon-a', current_setting('t.scorer_a'), array['pgtap-ev-b1'])$$,
    'delete with match A''s key and match B''s event id runs');
select is((select count(*)::int from public.events where id = 'pgtap-ev-b1'), 1,
    '... but leaves match B''s event in place');
select throws_ok($$select public.delete_events_with_token('pgtap-anon-a', null, array['pgtap-ev-a1'])$$,
    '42501', null, 'delete without a key is refused');
select lives_ok($$select public.delete_events_with_token('pgtap-anon-a', current_setting('t.scorer_a'), array['pgtap-ev-a1'])$$,
    'the scorer key deletes an event (undo)');
select is((select count(*)::int from public.events where match_id = 'pgtap-anon-a'), 1, 'the undone event is gone');

-- ── claim_scoring ─────────────────────────────────────────────────────────
select throws_ok($$select public.claim_scoring('pgtap-anon-a', 'dev-tablet')$$,
    '42501', null, 'claim_scoring without a key is refused');
select throws_ok($$select public.claim_scoring('pgtap-anon-a', '', current_setting('t.scorer_a'))$$,
    'P0001', 'device id required', 'claim_scoring needs a device id');
select lives_ok($$select public.claim_scoring('pgtap-anon-a', 'dev-tablet', current_setting('t.scorer_a'))$$,
    'the scorer key claims the scoring slot');
select is((select active_scorer_device_id from public.matches where id = 'pgtap-anon-a'), 'dev-tablet',
    'claim_scoring moves the active scorer');

-- ── After the end: the scorer key stops, the owner key goes on ────────────
select lives_ok($$select public.update_match('pgtap-anon-a', jsonb_build_object('ended_at', now()), current_setting('t.owner_a'))$$,
    'the owner ends the match');
select throws_ok(
    $$select public.append_event_with_token('pgtap-anon-a', current_setting('t.scorer_a'), 'pgtap-ev-late', 'dev-scorer', now(), 'point', '{}')$$,
    'P0001', 'match has ended; scorer keys are revoked', 'the scorer key cannot append after the end');
select throws_ok(
    $$select public.delete_events_with_token('pgtap-anon-a', current_setting('t.scorer_a'), array['pgtap-ev-a2'])$$,
    'P0001', 'match has ended; scorer keys are revoked', 'the scorer key cannot delete after the end');
select throws_ok(
    $$select public.claim_scoring('pgtap-anon-a', 'dev-scorer', current_setting('t.scorer_a'))$$,
    'P0001', 'match has ended; scorer keys are revoked', 'the scorer key cannot claim scoring after the end');
select lives_ok(
    $$select public.append_event_with_token('pgtap-anon-a', current_setting('t.owner_a'), 'pgtap-ev-fix', 'dev-owner', now(), 'score.correct', '{}')$$,
    'the owner key still appends after the end (corrections)');

-- ── Reset: old scorer links die at once ───────────────────────────────────
select isnt(
    set_config('t.scorer_a2', public.scorer_key('pgtap-anon-a', current_setting('t.owner_a'), true), true),
    current_setting('t.scorer_a'), 'reset mints a new scorer key');
select is(public.match_role('pgtap-anon-a', current_setting('t.scorer_a')), null, 'the old scorer key gives no role after reset');
select is(public.match_role('pgtap-anon-a', current_setting('t.scorer_a2')), 'scorer', 'the new scorer key gives the scorer role');
select isnt((select keys_reset_at from public.matches where id = 'pgtap-anon-a'), null, 'reset bumps keys_reset_at');

-- ── delete_match ──────────────────────────────────────────────────────────
select throws_ok($$select public.delete_match('pgtap-anon-a')$$, '42501', null, 'delete_match without a key is refused');
select lives_ok($$select public.delete_match('pgtap-anon-a', current_setting('t.owner_a'))$$,
    'the owner key deletes the match');

reset role;
select is(
    (select count(*)::int from public.matches where id = 'pgtap-anon-a')
      + (select count(*)::int from public.events where match_id = 'pgtap-anon-a')
      + (select count(*)::int from public.match_keys where match_id = 'pgtap-anon-a'),
    0, 'deleting a match removes its events and keys');
select is((select count(*)::int from public.matches where id = 'pgtap-anon-b'), 1, 'match B is untouched');

-- ── A match keeps its place in the lists when its shots are counted later ──
insert into public.matches (id, sport_family, sport_preset, updated_at)
    values ('pgtap-old', 'racquet', 'badminton-21', '2026-01-01T00:00:00Z');
update public.matches set rally_shots = '{"ev1":9}' where id = 'pgtap-old';
select is((select updated_at from public.matches where id = 'pgtap-old'), '2026-01-01T00:00:00Z'::timestamptz,
    'counting a match''s shots doesn''t make it the latest');
update public.matches set rally_shots = '{"ev1":8}', ended_at = now() where id = 'pgtap-old';
select is((select updated_at from public.matches where id = 'pgtap-old'), now(),
    'another change sent along with them does');

select * from finish();
rollback;
