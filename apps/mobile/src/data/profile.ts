import {
  fetchProfile as fetchProfileRow,
  updateProfile as updateProfileRow,
  type UserProfile,
} from '@sb/sync';

import { supabase } from './supabase';

export type { UserProfile };

export const fetchProfile = (userId: string) =>
  fetchProfileRow(supabase, userId);

export const updateProfile = (
  userId: string,
  patch: Partial<Pick<UserProfile, 'display_name'>>
) => updateProfileRow(supabase, userId, patch);
