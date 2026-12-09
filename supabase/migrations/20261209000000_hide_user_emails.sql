-- Profile emails stay private; anon keeps only what it reads.
--
-- users_read_public is using (true) over the whole row, so any client holding
-- SELECT on public.users could read every user's email. Profiles are public by
-- display name and avatar only (ARCHITECTURE, Profile rows): authenticated gets column
-- grants without email, anon gets nothing (as explicit_table_grants intended).
-- The signed-in user's own email comes from the auth session, not this table.
revoke all on public.users from anon, authenticated;
grant select (id, display_name, avatar_url, created_at, updated_at) on public.users to authenticated;
grant update (display_name, avatar_url) on public.users to authenticated;

-- role_permissions is read through get_my_permissions() (SECURITY DEFINER).
revoke all on public.role_permissions from anon;

-- The default grants handed anon TRUNCATE, REFERENCES, TRIGGER and MAINTAIN
-- here; it reads dynamic URLs (OBS) and nothing else.
revoke all on public.dynamic_urls from anon;
grant select on public.dynamic_urls to anon;

-- Signed-in only; PUBLIC (and so anon) held EXECUTE through the default grants.
revoke execute on function public.claim_matches(text[], text[]) from public, anon;
