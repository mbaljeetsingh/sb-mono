import type { Database } from '@sb/shared';

import { supabase } from './supabase';

export type UserProfile = Pick<
  Database['public']['Tables']['users']['Row'],
  'id' | 'email' | 'display_name' | 'avatar_url'
>;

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

export async function updateProfile(
  userId: string,
  patch: Partial<Pick<UserProfile, 'display_name'>>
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
