import { supabase } from './supabase';

const AVATARS = 'avatars';

/**
 * Delete the signed-in account, as the web app does: the delete_my_account
 * RPC removes owned matches (events cascade) and the auth user in one
 * transaction. Returns the deleted match ids so the caller can clear this
 * device's copies.
 */
export async function deleteMyAccount(userId: string): Promise<string[]> {
  // Read first: afterwards there is no row to find them by.
  const { data: owned, error } = await supabase
    .from('matches')
    .select('id')
    .eq('owner_id', userId);
  if (error) throw error;
  const { data: files } = await supabase.storage.from(AVATARS).list(userId);
  const avatarPaths = (files ?? []).map((file) => `${userId}/${file.name}`);

  // Idempotent, so a retry after a lost response still reaches the cleanup.
  const { error: rpcError } = await supabase.rpc('delete_my_account');
  if (rpcError) throw rpcError;

  // After the RPC, so a failed deletion never leaves a live account pointing
  // at a removed photo (photos are uploaded on the web).
  if (avatarPaths.length) {
    const { error: cleanupError } = await supabase.storage
      .from(AVATARS)
      .remove(avatarPaths);
    if (cleanupError) console.warn('[account] avatar cleanup', cleanupError);
  }
  return owned.map((row) => row.id);
}
