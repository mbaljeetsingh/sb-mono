import { listAvatarPaths, removeAvatars } from './avatars';
import { supabase } from './supabase';

/**
 * Delete the signed-in account: the delete_my_account RPC removes owned
 * matches (events cascade) and the auth user in one transaction. Returns the
 * deleted match ids so the caller can clear this device's copies.
 */
export async function deleteMyAccount(userId: string): Promise<string[]> {
  // Read first: afterwards there is no row to find them by.
  const { data: owned, error } = await supabase
    .from('matches')
    .select('id')
    .eq('owner_id', userId);
  if (error) throw error;
  const avatarPaths = await listAvatarPaths(userId).catch(() => []);

  // Idempotent, so a retry after a lost response still reaches the cleanup.
  const { error: rpcError } = await supabase.rpc('delete_my_account');
  if (rpcError) throw rpcError;

  // After the RPC, so a failed deletion never leaves a live account pointing
  // at a removed photo. Storage rejects SQL deletes, hence the client.
  await removeAvatars(avatarPaths).catch((cleanupError: unknown) =>
    console.warn('[account] avatar cleanup', cleanupError)
  );
  return owned.map((row) => row.id);
}
