-- Club members (#64): the join key, linking a name, unlinking.
-- Runs inside one transaction that is rolled back.
-- Run with `pnpm test:db` from the repo root (local stack up).
begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(45);

insert into auth.users (id, email, aud, role) values
    ('aaaaaaaa-0000-4000-8000-0000000000d1', 'owner-members@pgtap.test', 'authenticated', 'authenticated'),
    ('bbbbbbbb-0000-4000-8000-0000000000d2', 'raj-members@pgtap.test',   'authenticated', 'authenticated'),
    ('cccccccc-0000-4000-8000-0000000000d3', 'amit-members@pgtap.test',  'authenticated', 'authenticated');

select table_privs_are('public', 'club_keys', 'anon', array[]::text[], 'anon has no privileges on club_keys');
select table_privs_are('public', 'club_keys', 'authenticated', array[]::text[], 'authenticated has no privileges on club_keys');
select table_privs_are('public', 'club_members', 'anon', array[]::text[], 'anon has no privileges on club_members');
select table_privs_are('public', 'club_members', 'authenticated', array[]::text[], 'authenticated has no privileges on club_members');
select table_privs_are('public', 'club_added_names', 'anon', array[]::text[], 'anon has no privileges on club_added_names');
select table_privs_are('public', 'club_added_names', 'authenticated', array[]::text[], 'authenticated has no privileges on club_added_names');
select ok(not has_function_privilege('anon', 'public.join_club(text, text, text)', 'execute'), 'anon cannot link a name');

-- ── The owner makes a club and its join key ──────────────────────────────
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000d1","role":"authenticated","user_role":"free"}';
insert into public.clubs (id, owner_id, name, sports, players)
values ('pgtap-members', auth.uid(), 'Riverside', '{badminton}',
        '[{"id":"p_raj","name":"Raj"},{"id":"p_amit","name":"Amit"},{"id":"p_old","name":"Old","isRemoved":true},{"id":"p_own","name":"Owner"}]');
select isnt(public.club_join_key('pgtap-members'), null, 'the owner gets a join key');
select is(public.club_join_key('pgtap-members'), public.club_join_key('pgtap-members'), 'the key stays until reset');
create temp table keys as select public.club_join_key('pgtap-members') as old_key;
grant select on keys to authenticated;
select lives_ok($$select public.join_club('pgtap-members', null, 'p_own')$$, 'the owner links a name without the key');

-- ── Raj joins with the key ───────────────────────────────────────────────
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-0000000000d2","role":"authenticated","user_role":"free"}';
select throws_ok($$select public.club_join_key('pgtap-members')$$, '42501', null, 'only the owner reads the join key');
select throws_ok($$select public.join_club('pgtap-members', 'wrong', 'p_raj')$$, '42501', null, 'a wrong key links nothing');
select throws_ok($$select public.join_club('pgtap-members', null, 'p_raj')$$, '42501', null, 'no key links nothing');
select ok(public.check_club_join_key('pgtap-members', (select old_key from keys)), 'the link checks out');
select throws_ok($$select public.join_club('pgtap-members', (select old_key from keys), 'p_old')$$, 'P0002', null, 'a removed name cannot be linked');
select throws_ok($$select public.join_club('pgtap-members', (select old_key from keys), 'p_nobody')$$, 'P0002', null, 'a name not in the club cannot be linked');
select throws_ok($$select public.join_club('pgtap-members', (select old_key from keys), 'p_own')$$, '23505', null, 'a linked name cannot be claimed again');
select lives_ok($$select public.join_club('pgtap-members', (select old_key from keys), 'p_raj')$$, 'Raj links his name with the key');
select lives_ok($$select public.join_club('pgtap-members', (select old_key from keys), 'p_amit')$$, 'Raj moves his link to another name');
select is((select array_agg(player_id) from public.get_club_members('pgtap-members') where is_me), array['p_amit'], 'one name per account: the move frees the old one');
select lives_ok($$select public.join_club('pgtap-members', (select old_key from keys), 'p_raj')$$, 'and back');
select is((select count(*)::int from public.get_club_members('pgtap-members') where is_me), 1, 'Raj sees which name is his');
select is((select count(*)::int from public.get_club_members('pgtap-members') where email_hint is not null), 0, 'a member sees no emails');

-- ── Amit can't unlink Raj; the reset key stops working ───────────────────
set local request.jwt.claims to '{"sub":"cccccccc-0000-4000-8000-0000000000d3","role":"authenticated","user_role":"free"}';
select throws_ok($$select public.unlink_club_player('pgtap-members', 'p_raj')$$, '42501', null, 'another member cannot unlink a name');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000d1","role":"authenticated","user_role":"free"}';
select is((select email_hint from public.get_club_members('pgtap-members') where player_id = 'p_raj'), 'ra•••@pgtap.test', 'the owner sees the start of each email');
select isnt(public.club_join_key('pgtap-members', true), (select old_key from keys), 'a reset makes a new key');
set local request.jwt.claims to '{"sub":"cccccccc-0000-4000-8000-0000000000d3","role":"authenticated","user_role":"free"}';
select ok(not public.check_club_join_key('pgtap-members', (select old_key from keys)), 'the old link no longer checks out');
select throws_ok($$select public.join_club('pgtap-members', (select old_key from keys), 'p_amit')$$, '42501', null, 'the old key links nothing');

-- ── Unlinking ────────────────────────────────────────────────────────────
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-0000000000d2","role":"authenticated","user_role":"free"}';
select lives_ok($$select public.unlink_club_player('pgtap-members', 'p_raj')$$, 'Raj unlinks himself');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000d1","role":"authenticated","user_role":"free"}';
select lives_ok($$select public.unlink_club_player('pgtap-members', 'p_own')$$, 'the owner unlinks a name');
reset role;
select is((select count(*)::int from public.club_members where club_id = 'pgtap-members'), 0, 'both names are free again');

-- ── Joining with a new name ─────────────────────────────────────────────
create temp table new_key as select join_key from public.club_keys where club_id = 'pgtap-members';
create temp table joined (id text);
insert into joined values (null);
grant select on new_key to authenticated;
grant all on joined to authenticated;
set local role authenticated;
set local request.jwt.claims to '{"sub":"cccccccc-0000-4000-8000-0000000000d3","role":"authenticated","user_role":"free"}';
select throws_ok($$select public.join_club_as_new('pgtap-members', 'wrong', 'Asha')$$, '42501', null, 'a new name needs the key');
select throws_ok($$select public.join_club_as_new('pgtap-members', (select join_key from new_key), '   ')$$, '22023', null, 'a blank name is refused');
select throws_ok($$select public.join_club_as_new('pgtap-members', (select join_key from new_key), ' raj ')$$, '23505', null, 'a name already in the club is refused, whatever its case');
update joined set id = public.join_club_as_new('pgtap-members', (select join_key from new_key), '  Asha   K ');
select is((select player_id from public.get_club_members('pgtap-members') where is_me), (select id from joined), 'Amit joins as a new name and is linked to it');
select lives_ok($$select public.join_club('pgtap-members', (select join_key from new_key), 'p_amit')$$, 'he can still move to a listed name');
set local request.jwt.claims to '{"sub":"aaaaaaaa-0000-4000-8000-0000000000d1","role":"authenticated","user_role":"free"}';
select is(public.join_club_as_new('pgtap-members', null, 'old'), 'p_old', 'joining with a removed name brings that name back');
reset role;
select is((select p->>'name' from public.clubs c, jsonb_array_elements(c.players) p where c.id = 'pgtap-members' and p->>'id' = (select id from joined)), 'Asha K', 'the name is added to the club, spaces tidied');
select is((select count(*)::int from public.club_members where club_id = 'pgtap-members' and user_id = 'cccccccc-0000-4000-8000-0000000000d3'), 1, 'still one name per account');
set local role authenticated;
set local request.jwt.claims to '{"sub":"cccccccc-0000-4000-8000-0000000000d3","role":"authenticated","user_role":"free"}';
select lives_ok($$select public.unlink_club_player('pgtap-members', 'p_amit')$$, 'Amit unlinks himself');
select throws_ok($$select public.join_club_as_new('pgtap-members', (select join_key from new_key), 'Zed')$$, '42501', null,
    'an account adds one name per club, even after unlinking');
set local request.jwt.claims to '{"sub":"bbbbbbbb-0000-4000-8000-0000000000d2","role":"authenticated","user_role":"free"}';
select lives_ok($$select public.join_club_as_new('pgtap-members', (select join_key from new_key), 'Ravi')$$, 'another account can still add its name');
reset role;
delete from public.club_members where club_id = 'pgtap-members';

-- ── Anyone with the club link sees linked names, not accounts ────────────
insert into public.club_members (club_id, user_id, player_id)
values ('pgtap-members', 'bbbbbbbb-0000-4000-8000-0000000000d2', 'p_raj');
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select is((select count(*)::int from public.get_club_members('pgtap-members') where player_id = 'p_raj' and not is_me), 1,
    'a visitor sees the linked name');
select is((select count(*)::int from public.get_club_members('pgtap-members') where email_hint is not null), 0, 'a visitor sees no emails');

-- ── Removing a name unlinks its account ─────────────────────────────────
reset role;
insert into public.club_members (club_id, user_id, player_id)
values ('pgtap-members', 'cccccccc-0000-4000-8000-0000000000d3', 'p_amit');
update public.clubs
set players = (select jsonb_agg(case when p->>'id' = 'p_amit' then p || '{"isRemoved":true}' else p end)
               from jsonb_array_elements(players) p)
where id = 'pgtap-members';
select is((select count(*)::int from public.club_members where club_id = 'pgtap-members' and player_id = 'p_amit'), 0,
    'removing a name from the club unlinks its account');

select * from finish();
rollback;
