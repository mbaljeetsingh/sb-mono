-- Schema-level pins for the security boundary (ARCHITECTURE §4.4).
-- Runs inside one transaction that is rolled back: nothing here persists.
-- Run with `pnpm exec supabase test db` from the repo root (local stack up).
begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(27);

-- RLS is on for every public table, so a table added without policies is
-- closed, not open.
select is_empty(
    $$select relname::text from pg_class
      where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity$$,
    'every table in public has row level security enabled'
);

-- The old readable write token is gone: secrets live only in match_keys.
select hasnt_column('public', 'matches', 'write_token', 'matches has no write_token column');

-- match_keys: no grants, no policies, not broadcast.
select table_privs_are('public', 'match_keys', 'anon', array[]::text[], 'anon has no privileges on match_keys');
select table_privs_are('public', 'match_keys', 'authenticated', array[]::text[], 'authenticated has no privileges on match_keys');
select is_empty(
    $$select policyname::text from pg_policies where schemaname = 'public' and tablename = 'match_keys'$$,
    'match_keys has no RLS policies'
);
select set_eq(
    $$select tablename::text from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public'$$,
    array['dynamic_urls', 'events', 'matches'],
    'realtime publishes only matches, events and dynamic_urls (never match_keys)'
);

-- user_roles feeds the user_role JWT claim: no client role may touch it.
select table_privs_are('public', 'user_roles', 'anon', array[]::text[], 'anon has no privileges on user_roles');
select table_privs_are('public', 'user_roles', 'authenticated', array[]::text[], 'authenticated has no privileges on user_roles');

-- Profiles: anon reads nothing; authenticated reads every column but email
-- and edits only display_name and avatar_url.
select table_privs_are('public', 'users', 'anon', array[]::text[], 'anon has no privileges on users');
select table_privs_are('public', 'users', 'authenticated', array[]::text[], 'authenticated has no table-wide privileges on users');
select set_eq(
    $$select attname::text from pg_attribute
      where attrelid = 'public.users'::regclass and attnum > 0 and not attisdropped
        and has_column_privilege('authenticated', attrelid, attnum, 'select')$$,
    array['id', 'display_name', 'avatar_url', 'created_at', 'updated_at'],
    'authenticated can select every users column except email');
select set_eq(
    $$select attname::text from pg_attribute
      where attrelid = 'public.users'::regclass and attnum > 0 and not attisdropped
        and has_column_privilege('authenticated', attrelid, attnum, 'update')$$,
    array['display_name', 'avatar_url'],
    'authenticated can update only display_name and avatar_url');
select table_privs_are('public', 'role_permissions', 'anon', array[]::text[], 'anon has no privileges on role_permissions');
select table_privs_are('public', 'dynamic_urls', 'anon', array['SELECT'], 'anon only reads dynamic_urls');
select ok(not has_function_privilege('anon', 'public.claim_matches(text[], text[])', 'execute'),
    'anon cannot execute claim_matches');

-- The write policies on matches and events: no anonymous write policy may
-- come back (anonymous matches are written only through the key-checked RPCs).
select policies_are('public', 'matches',
    array['matches_read_by_id', 'matches_update_owner', 'matches_delete_owner'],
    'matches has only the public read and the signed-in owner update/delete policies');
select policies_are('public', 'events',
    array['events_read_by_match', 'events_insert_owner', 'events_delete_owner'],
    'events has only the public read and the signed-in owner insert/delete policies');
select policy_roles_are('public', 'matches', 'matches_update_owner', array['authenticated'],
    'matches_update_owner applies to authenticated only');
select policy_roles_are('public', 'matches', 'matches_delete_owner', array['authenticated'],
    'matches_delete_owner applies to authenticated only');
select policy_roles_are('public', 'events', 'events_insert_owner', array['authenticated'],
    'events_insert_owner applies to authenticated only');
select policy_roles_are('public', 'events', 'events_delete_owner', array['authenticated'],
    'events_delete_owner applies to authenticated only');
select is_empty(
    $$select policyname::text from pg_policies
      where schemaname = 'public' and tablename = 'events' and cmd = 'UPDATE'$$,
    'events has no UPDATE policy (the log is append-only)'
);

-- Internal helpers stay locked.
select is_empty(
    $$select p.proname::text || ' / ' || r.rolname
      from pg_proc p
      cross join (values ('anon'), ('authenticated')) as r(rolname)
      where p.pronamespace = 'public'::regnamespace
        and p.proname in ('assert_can_score', 'assert_owner', 'new_match_key',
                          'cleanup_anonymous_matches', 'custom_access_token_hook',
                          'matches_check_club')
        and has_function_privilege(r.rolname, p.oid, 'execute')$$,
    'internal helpers are not executable by anon or authenticated'
);
select ok(not has_function_privilege('anon', 'public.delete_my_account()', 'execute'),
    'anon cannot execute delete_my_account');

-- Every SECURITY DEFINER function a client can reach. A new one fails this
-- test on purpose: decide whether it belongs to the boundary, then add it.
-- handle_new_user reaches anon through the default function grants; it is
-- inert (a trigger function can't be called directly).
select set_eq(
    $$select p.proname::text from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.prosecdef
        and has_function_privilege('anon', p.oid, 'execute')$$,
    array['append_event_with_token', 'authorize', 'check_club_join_key', 'claim_scoring',
          'club_role', 'create_match', 'delete_events_with_token', 'delete_match', 'get_club', 'get_club_members',
          'get_my_permissions', 'handle_new_user', 'match_role', 'scorer_key', 'update_match'],
    'the SECURITY DEFINER functions anon can execute are exactly the expected set'
);
select set_eq(
    $$select p.proname::text from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.prosecdef
        and has_function_privilege('authenticated', p.oid, 'execute')$$,
    array['add_club_players', 'append_event_with_token', 'authorize', 'check_club_join_key', 'claim_matches',
          'claim_scoring', 'club_join_key', 'club_role', 'create_match', 'delete_events_with_token', 'delete_match',
          'delete_my_account', 'get_club', 'get_club_members', 'get_clubs_i_run', 'get_my_memberships', 'get_my_permissions',
          'handle_new_user', 'join_club', 'join_club_as_new', 'match_role', 'scorer_key', 'set_club_role',
          'unlink_club_player', 'update_match'],
    'the SECURITY DEFINER functions authenticated can execute are exactly the expected set'
);

-- A SECURITY DEFINER function without a pinned search_path can be hijacked
-- through objects a caller creates earlier on the path.
select is_empty(
    $$select p.proname::text from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.prosecdef
        and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')$$,
    'every SECURITY DEFINER function in public pins its search_path'
);

select * from finish();
rollback;
