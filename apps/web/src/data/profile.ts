import {
  type AppPermission,
  fetchMyPermissions as fetchPermissions,
  fetchProfile as fetchProfileRow,
  updateProfile as updateProfileRow,
  type UserProfile,
} from '@sb/sync';
import { supabase } from './supabase';

export type { AppPermission, UserProfile };

export const fetchProfile = (userId: string) =>
  fetchProfileRow(supabase, userId);

/** Permissions of the caller's role (get_my_permissions RPC). */
export const fetchMyPermissions = () => fetchPermissions(supabase);

export const updateProfile = (
  userId: string,
  patch: Partial<Pick<UserProfile, 'display_name' | 'avatar_url'>>
) => updateProfileRow(supabase, userId, patch);
