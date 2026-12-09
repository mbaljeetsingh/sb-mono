import { deleteMyAccount as deleteAccount } from '@sb/sync';

import { supabase } from './supabase';

/** Delete the signed-in account (@sb/sync); returns the deleted match ids so
 *  the caller can clear this device's copies. */
export const deleteMyAccount = (userId: string): Promise<string[]> =>
  deleteAccount(supabase, userId);
