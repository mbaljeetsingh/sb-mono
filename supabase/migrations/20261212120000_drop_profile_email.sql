-- Profiles keep no email. public.users.email was a copy taken at sign-up that
-- nothing read (clients lost access on 2026-12-09) and nothing updated, so it
-- kept the old address after an account changed its email. The address lives
-- only in auth.users; the signed-in user's own comes from the auth session.
drop index if exists public.users_email_idx;
alter table public.users drop column email;

-- The new-signup trigger, as before without the email column: create the
-- profile row and grant the default 'free' role. OAuth-aware: display_name
-- from user_meta.display_name (email signup) or full_name/name (Google), else
-- the start of the email; avatar_url from user_meta.avatar_url/picture.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    user_email      text;
    user_meta       jsonb;
    derived_name    text;
    derived_avatar  text;
begin
    select email, raw_user_meta_data
    into user_email, user_meta
    from auth.users
    where id = new.id;

    derived_name := coalesce(
        user_meta ->> 'display_name',
        user_meta ->> 'full_name',
        user_meta ->> 'name'
    );

    -- Fallback: the part before @ for email signups with no provider name.
    if derived_name is null and user_email is not null then
        derived_name := split_part(user_email, '@', 1);
    end if;

    derived_avatar := coalesce(
        user_meta ->> 'avatar_url',
        user_meta ->> 'picture'
    );

    insert into public.users (id, display_name, avatar_url, created_at, updated_at)
    values (new.id, derived_name, derived_avatar, now(), now())
    on conflict (id) do update set
        display_name = coalesce(public.users.display_name, excluded.display_name),
        avatar_url   = coalesce(public.users.avatar_url, excluded.avatar_url);

    insert into public.user_roles (user_id, role)
    values (new.id, 'free'::public.app_role)
    on conflict (user_id, role) do nothing;

    return new;
end;
$$;
