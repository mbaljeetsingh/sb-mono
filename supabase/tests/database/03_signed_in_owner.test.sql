-- Signed-in owners: owned matches, claiming anonymous ones, and privilege escalation.
-- Runs inside one transaction that is rolled back: nothing here persists.
-- Run with `pnpm exec supabase test db` from the repo root (local stack up).
begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(53);

-- ── Fixtures (as postgres) ─────────────────────────────────────────────────
insert into auth.users (id, email, aud, role) values
    ('aaaaaaaa-0000-4000-8000-00000000000a', 'alice@pgtap.test', 'authenticated', 'authenticated'),
    ('bbbbbbbb-0000-4000-8000-00000000000b',   'bob@pgtap.test',   'authenticated', 'authenticated');

select is((select role::text from public.user_roles where user_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'free',
    'a new auth user gets the free role (handle_new_user)');
select is((select count(*)::int from public.users where id in ('aaaaaaaa-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-00000000000b')), 2,
    'a new auth user gets a profile row');

-- ── Bob creates a match ────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated","user_role":"free"}';

select isnt(
    set_config('t.bob_key', public.create_match(
        '{"id":"pgtap-owned-bob","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb), true),
    null, 'a signed-in user''s create_match returns an owner key too');
select lives_ok(
    $$insert into public.events (id, match_id, device_id, ts, type) values ('pgtap-ev-bob1', 'pgtap-owned-bob', 'dev-bob', now(), 'point')$$,
    'the signed-in owner inserts an event directly');

-- ── Alice creates a match, forging Bob as owner ───────────────────────────
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated","user_role":"free"}';

select isnt(
    set_config('t.alice_key', public.create_match(
        '{"id":"pgtap-owned-alice","sport_family":"racquet","sport_preset":"badminton-21","owner_id":"bbbbbbbb-0000-4000-8000-00000000000b"}'::jsonb), true),
    null, 'alice creates a match');
select is((select owner_id from public.matches where id = 'pgtap-owned-alice'), 'aaaaaaaa-0000-4000-8000-00000000000a'::uuid,
    'create_match sets owner_id to the caller, ignoring the payload');
select is(public.match_role('pgtap-owned-alice'), 'owner', 'the signed-in owner holds the owner role without a key');
select is(public.match_role('pgtap-owned-bob'), null, 'another user''s match gives no role');
select throws_ok(
    $$insert into public.matches (id, sport_family, sport_preset, owner_id) values ('pgtap-direct', 'racquet', 'badminton-21', auth.uid())$$,
    '42501', null, 'a signed-in user cannot insert a match directly (create_match only)');

-- Own match: direct writes allowed, ownership can't be given away.
with u as (update public.matches set venue = 'Court 1' where id = 'pgtap-owned-alice' returning 1)
select is(count(*)::int, 1, 'the owner updates their match directly') from u;
select throws_ok(
    $$update public.matches set owner_id = 'bbbbbbbb-0000-4000-8000-00000000000b' where id = 'pgtap-owned-alice'$$,
    '42501', null, 'the owner cannot hand the match to another user');
select is((public.update_match('pgtap-owned-alice', '{"venue":"Hall 1"}'::jsonb)).venue, 'Hall 1',
    'update_match needs no key for the signed-in owner');
select lives_ok(
    $$select public.append_event_with_token('pgtap-owned-alice', null, 'pgtap-ev-alice1', 'dev-alice', now(), 'point', '{}')$$,
    'append_event_with_token needs no key for the signed-in owner');
with u as (update public.events set type = 'undo' where id = 'pgtap-ev-alice1' returning 1)
select is(count(*)::int, 0, 'even the owner cannot rewrite an event (append-only)') from u;

-- Bob's match: Alice can read it and nothing else.
select is((select count(*)::int from public.matches where id = 'pgtap-owned-bob'), 1, 'alice can read bob''s match');
select is((select count(*)::int from public.events where match_id = 'pgtap-owned-bob'), 1, 'alice can read bob''s events');
with u as (update public.matches set venue = 'hijack' where id = 'pgtap-owned-bob' returning 1)
select is(count(*)::int, 0, 'alice cannot update bob''s match directly') from u;
with d as (delete from public.matches where id = 'pgtap-owned-bob' returning 1)
select is(count(*)::int, 0, 'alice cannot delete bob''s match directly') from d;
with d as (delete from public.events where match_id = 'pgtap-owned-bob' returning 1)
select is(count(*)::int, 0, 'alice cannot delete bob''s events directly') from d;
select throws_ok(
    $$insert into public.events (id, match_id, device_id, ts, type) values ('pgtap-ev-x', 'pgtap-owned-bob', 'dev-alice', now(), 'point')$$,
    '42501', null, 'alice cannot insert an event into bob''s match directly');
select throws_ok($$select public.update_match('pgtap-owned-bob', '{"venue":"x"}'::jsonb)$$,
    '42501', null, 'alice cannot update_match bob''s match');
select throws_ok(
    $$select public.append_event_with_token('pgtap-owned-bob', null, 'pgtap-ev-x', 'dev-alice', now(), 'point', '{}')$$,
    '42501', null, 'alice cannot append to bob''s match');
select throws_ok($$select public.claim_scoring('pgtap-owned-bob', 'dev-alice')$$,
    '42501', null, 'alice cannot claim scoring on bob''s match');
select throws_ok($$select public.scorer_key('pgtap-owned-bob')$$,
    '42501', null, 'alice cannot mint a scorer key for bob''s match');
select throws_ok($$select public.delete_match('pgtap-owned-bob')$$,
    '42501', null, 'alice cannot delete_match bob''s match');

-- ── Hand-over on an owned match: the scorer key (?wt=) scores, nothing else ──
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated","user_role":"free"}';

select isnt(
    set_config('t.alice_scorer', public.scorer_key('pgtap-owned-alice'), true),
    null, 'the signed-in owner mints a scorer key without an owner key');
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated","user_role":"free"}';

select is(public.match_role('pgtap-owned-alice', current_setting('t.alice_scorer')), 'scorer',
    'another signed-in user holding the scorer key is a scorer, not an owner');
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select lives_ok(
    $$select public.append_event_with_token('pgtap-owned-alice', current_setting('t.alice_scorer'), 'pgtap-ev-handover', 'dev-helper', now(), 'point', '{}')$$,
    'a device holding the scorer key scores on an owned match');
select throws_ok($$select public.update_match('pgtap-owned-alice', '{"venue":"x"}'::jsonb, current_setting('t.alice_scorer'))$$,
    '42501', null, 'the scorer key cannot edit an owned match');
select throws_ok($$select public.delete_match('pgtap-owned-alice', current_setting('t.alice_scorer'))$$,
    '42501', null, 'the scorer key cannot delete an owned match');

-- Signed in but without the user_role claim: authorize() says no, so the
-- match is created anonymous (as documented in create_match).
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated"}';
select isnt(
    public.create_match('{"id":"pgtap-norole","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb),
    null, 'create_match without a user_role claim still returns a key');
select is((select owner_id from public.matches where id = 'pgtap-norole'), null,
    '... and makes an anonymous match');

-- ── Claiming anonymous matches on sign-in ─────────────────────────────────
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select isnt(
    set_config('t.k1', public.create_match('{"id":"pgtap-claim-1","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb), true),
    null, 'anon creates match claim-1');
select isnt(
    set_config('t.k2', public.create_match('{"id":"pgtap-claim-2","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb), true),
    null, 'anon creates match claim-2');
select throws_ok(
    $$select public.claim_matches(array['pgtap-claim-1'], array[current_setting('t.k1')])$$,
    '42501', null, 'anon cannot claim matches');

set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated","user_role":"free"}';

select is(
    public.claim_matches(
        array['pgtap-claim-1', 'pgtap-claim-2', 'pgtap-owned-bob'],
        array[current_setting('t.k1'), 'wrong-key', current_setting('t.bob_key')]),
    1, 'claim_matches takes only anonymous matches whose owner key matches');
select is((select owner_id from public.matches where id = 'pgtap-claim-1'), 'aaaaaaaa-0000-4000-8000-00000000000a'::uuid,
    'the keyed anonymous match now belongs to alice');
select is((select owner_id from public.matches where id = 'pgtap-claim-2'), null,
    'a wrong key claims nothing');
select is((select owner_id from public.matches where id = 'pgtap-owned-bob'), 'bbbbbbbb-0000-4000-8000-00000000000b'::uuid,
    'an owned match cannot be claimed, even with its owner key');
select is(public.claim_matches(array['pgtap-claim-1'], array[current_setting('t.k1')]), 0,
    'claiming twice is a no-op');

-- Pins current behaviour: the creating device's owner key keeps the owner
-- role after its match is claimed (match_role checks the key regardless of
-- owner_id).
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is(public.match_role('pgtap-claim-1', current_setting('t.k1')), 'owner',
    'the creating device''s owner key still owns a claimed match');

set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-00000000000b","role":"authenticated","user_role":"free"}';

select throws_ok($$select public.update_match('pgtap-claim-1', '{"venue":"x"}'::jsonb)$$,
    '42501', null, 'bob cannot edit the match alice claimed');

-- ── Privilege escalation ──────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-00000000000a","role":"authenticated","user_role":"free"}';

select throws_ok(
    $$insert into public.user_roles (user_id, role) values (auth.uid(), 'admin')$$,
    '42501', null, 'a user cannot grant themselves a role');
select throws_ok(
    $$insert into public.role_permissions (role, permission) values ('free', 'admin.users.manage_roles')$$,
    '42501', null, 'a user cannot add permissions to a role');
with u as (update public.role_permissions set role = 'free' where role = 'admin' returning 1)
select is(count(*)::int, 0, 'a user cannot rewrite role_permissions') from u;
with u as (update public.users set display_name = 'hijack' where id = 'bbbbbbbb-0000-4000-8000-00000000000b' returning 1)
select is(count(*)::int, 0, 'a user cannot edit another user''s profile') from u;
with u as (update public.users set display_name = 'Alice' where id = 'aaaaaaaa-0000-4000-8000-00000000000a' returning 1)
select is(count(*)::int, 1, 'a user edits their own profile') from u;

-- ── Profile emails stay private (ARCHITECTURE §4.4: name + avatar are public) ─
select is((select display_name from public.users where id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 'bob',
    'a signed-in user reads another user''s display name');
select throws_ok($$select email from public.users where id = 'bbbbbbbb-0000-4000-8000-00000000000b'$$,
    '42501', null, 'a signed-in user cannot read another user''s email');
select throws_ok($$select * from public.users where id = auth.uid()$$,
    '42501', null, '... nor their own through public.users (it comes from the auth session)');
select throws_ok($$update public.users set email = 'x@pgtap.test' where id = auth.uid()$$,
    '42501', null, 'a user cannot change the email on their profile row');
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok($$select email from public.users$$, '42501', null, 'anon cannot read users'' emails');
select throws_ok($$select display_name from public.users$$, '42501', null, 'anon cannot read profiles at all');

select * from finish();
rollback;
