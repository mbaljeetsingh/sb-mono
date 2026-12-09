import type { Database } from '@sb/shared';
import type { SyncSupabaseClient } from './remote/client';

// The signed-in user's profile row (`public.users`) and role permissions.
// Email isn't readable from `public.users`; it comes from the auth session.

export type UserProfile = Pick<
  Database['public']['Tables']['users']['Row'],
  'id' | 'display_name' | 'avatar_url'
>;

export type AppPermission = Database['public']['Enums']['app_permission'];

const PROFILE_COLUMNS = 'id, display_name, avatar_url';

export async function fetchProfile(
  supabase: SyncSupabaseClient,
  userId: string
): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('users')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(
  supabase: SyncSupabaseClient,
  userId: string,
  patch: Partial<Pick<UserProfile, 'display_name' | 'avatar_url'>>
): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('users')
    .update(patch)
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

/** Permissions of the caller's role (get_my_permissions RPC). */
export async function fetchMyPermissions(
  supabase: SyncSupabaseClient
): Promise<AppPermission[]> {
  const { data, error } = await supabase.rpc('get_my_permissions');
  if (error) throw error;
  return (data ?? []) as AppPermission[];
}
