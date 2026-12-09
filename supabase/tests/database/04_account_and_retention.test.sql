-- Account deletion, dynamic overlay URLs and the anonymous-match retention sweep.
-- Runs inside one transaction that is rolled back: nothing here persists.
-- Run with `pnpm exec supabase test db` from the repo root (local stack up).
begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(23);

-- ── Fixtures ───────────────────────────────────────────────────────────────
insert into auth.users (id, email, aud, role) values
    ('dddddddd-0000-4000-8000-00000000000d', 'dora@pgtap.test', 'authenticated', 'authenticated'),
    ('eeeeeeee-0000-4000-8000-00000000000e',  'eve@pgtap.test',  'authenticated', 'authenticated');

set local role authenticated;
set local request.jwt.claims to '{"sub":"dddddddd-0000-4000-8000-00000000000d","role":"authenticated","user_role":"free"}';

select isnt(public.create_match('{"id":"pgtap-del-dora","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb), null, 'dora creates a match');
select lives_ok(
    $$select public.append_event_with_token('pgtap-del-dora', null, 'pgtap-ev-dora1', 'dev-dora', now(), 'point', '{}')$$,
    'dora scores a point');
set local role authenticated;
set local request.jwt.claims to '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated","user_role":"free"}';

select isnt(public.create_match('{"id":"pgtap-del-eve","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb), null, 'eve creates a match');
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select isnt(public.create_match('{"id":"pgtap-del-anon","sport_family":"racquet","sport_preset":"badminton-21"}'::jsonb), null, 'anon creates a match');

-- ── Dynamic overlay URLs: public read by id, owner-only writes ────────────
set local role authenticated;
set local request.jwt.claims to '{"sub":"dddddddd-0000-4000-8000-00000000000d","role":"authenticated","user_role":"free"}';

select lives_ok(
    $$insert into public.dynamic_urls (id, owner_id, current_match_id) values ('pgtap-dyn-dora', auth.uid(), 'pgtap-del-dora')$$,
    'dora creates a dynamic URL');
select throws_ok(
    $$insert into public.dynamic_urls (id, owner_id) values ('pgtap-dyn-forged', 'eeeeeeee-0000-4000-8000-00000000000e')$$,
    '42501', null, 'dora cannot create a dynamic URL owned by eve');
set local role authenticated;
set local request.jwt.claims to '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated","user_role":"free"}';

with u as (update public.dynamic_urls set current_match_id = 'pgtap-del-eve' where id = 'pgtap-dyn-dora' returning 1)
select is(count(*)::int, 0, 'eve cannot rebind dora''s dynamic URL') from u;
with d as (delete from public.dynamic_urls where id = 'pgtap-dyn-dora' returning 1)
select is(count(*)::int, 0, 'eve cannot delete dora''s dynamic URL') from d;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is((select current_match_id from public.dynamic_urls where id = 'pgtap-dyn-dora'), 'pgtap-del-dora',
    'anon (OBS) reads a dynamic URL by id');
select throws_ok(
    $$update public.dynamic_urls set current_match_id = null where id = 'pgtap-dyn-dora'$$,
    '42501', null, 'anon cannot rebind a dynamic URL');
select throws_ok(
    $$insert into public.dynamic_urls (id, owner_id) values ('pgtap-dyn-anon', 'dddddddd-0000-4000-8000-00000000000d')$$,
    '42501', null, 'anon cannot create a dynamic URL');

-- ── delete_my_account ─────────────────────────────────────────────────────
select throws_ok($$select public.delete_my_account()$$, '42501', null, 'anon cannot call delete_my_account');
set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated"}';
select throws_ok($$select public.delete_my_account()$$, '28000', 'Not authenticated',
    'delete_my_account refuses a token without a subject');

set local role authenticated;
set local request.jwt.claims to '{"sub":"dddddddd-0000-4000-8000-00000000000d","role":"authenticated","user_role":"free"}';

select lives_ok($$select public.delete_my_account()$$, 'dora deletes her account');

reset role;
select is(
    (select count(*)::int from public.matches where id = 'pgtap-del-dora')
      + (select count(*)::int from public.events where match_id = 'pgtap-del-dora')
      + (select count(*)::int from public.match_keys where match_id = 'pgtap-del-dora'),
    0, 'her matches go with their events and keys (not left behind as anonymous matches)');
select is(
    (select count(*)::int from auth.users where id = 'dddddddd-0000-4000-8000-00000000000d')
      + (select count(*)::int from public.users where id = 'dddddddd-0000-4000-8000-00000000000d')
      + (select count(*)::int from public.user_roles where user_id = 'dddddddd-0000-4000-8000-00000000000d')
      + (select count(*)::int from public.dynamic_urls where owner_id = 'dddddddd-0000-4000-8000-00000000000d'),
    0, 'her auth user, profile, roles and dynamic URLs are gone');
select set_eq(
    $$select id from public.matches where id in ('pgtap-del-eve', 'pgtap-del-anon')$$,
    array['pgtap-del-eve', 'pgtap-del-anon'],
    'other users'' and anonymous matches are untouched');
select is((select count(*)::int from auth.users where id = 'eeeeeeee-0000-4000-8000-00000000000e'), 1, 'other users are untouched');

-- ── cleanup_anonymous_matches (the hourly pg_cron sweep) ──────────────────
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select throws_ok($$select public.cleanup_anonymous_matches()$$, '42501', null, 'anon cannot run the sweep');
set local role authenticated;
set local request.jwt.claims to '{"sub":"eeeeeeee-0000-4000-8000-00000000000e","role":"authenticated","user_role":"free"}';

select throws_ok($$select public.cleanup_anonymous_matches()$$, '42501', null, 'a signed-in user cannot run the sweep');

reset role;
insert into public.matches (id, owner_id, sport_family, sport_preset, created_at) values
    ('pgtap-gc-empty-new',     null,     'racquet', 'badminton-21', now() - interval '30 minutes'),
    ('pgtap-gc-empty-old',     null,     'racquet', 'badminton-21', now() - interval '2 hours'),
    ('pgtap-gc-played-recent', null,     'racquet', 'badminton-21', now() - interval '29 days'),
    ('pgtap-gc-played-old',    null,     'racquet', 'badminton-21', now() - interval '31 days'),
    ('pgtap-gc-owned-old',     'eeeeeeee-0000-4000-8000-00000000000e', 'racquet', 'badminton-21', now() - interval '400 days');
insert into public.events (id, match_id, device_id, ts, type) values
    ('pgtap-ev-gc1', 'pgtap-gc-played-recent', 'dev', now(), 'point'),
    ('pgtap-ev-gc2', 'pgtap-gc-played-old',    'dev', now(), 'point');
insert into public.match_keys (match_id, owner_key) values ('pgtap-gc-empty-old', 'pgtap-key');

select lives_ok($$select public.cleanup_anonymous_matches()$$, 'the sweep runs');
select set_eq(
    $$select id from public.matches where id like 'pgtap-gc-%'$$,
    array['pgtap-gc-empty-new', 'pgtap-gc-played-recent', 'pgtap-gc-owned-old'],
    'the sweep drops empty anonymous matches after 1h and played ones after 30 days, never owned ones');
select is(
    (select count(*)::int from public.match_keys where match_id = 'pgtap-gc-empty-old')
      + (select count(*)::int from public.events where id = 'pgtap-ev-gc2'),
    0, 'swept matches take their keys and events with them');

select * from finish();
rollback;
