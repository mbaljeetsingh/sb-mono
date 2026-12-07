import type { Database } from '@sb/shared';
import { supabase, type Tables } from './supabase';

export type UserProfile = Pick<
  Tables<'users'>,
  'id' | 'email' | 'display_name' | 'avatar_url'
>;

export type AppPermission = Database['public']['Enums']['app_permission'];

const PROFILE_COLUMNS = 'id, email, display_name, avatar_url';

export async function fetchProfile(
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

/** Permissions of the caller's role (get_my_permissions RPC). */
export async function fetchMyPermissions(): Promise<AppPermission[]> {
  const { data, error } = await supabase.rpc('get_my_permissions');
  if (error) throw error;
  return (data ?? []) as AppPermission[];
}

export async function updateProfile(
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
