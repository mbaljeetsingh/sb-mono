import type { SyncSupabaseClient } from './remote/client';

export const AVATARS_BUCKET = 'avatars';

/** Every file in the user's avatar folder. */
export async function listAvatarPaths(
  supabase: SyncSupabaseClient,
  userId: string
): Promise<string[]> {
  const { data, error } = await supabase.storage
    .from(AVATARS_BUCKET)
    .list(userId);
  if (error) throw error;
  return data.map((file) => `${userId}/${file.name}`);
}

export async function removeAvatars(
  supabase: SyncSupabaseClient,
  paths: readonly string[]
): Promise<void> {
  if (!paths.length) return;
  const { error } = await supabase.storage
    .from(AVATARS_BUCKET)
    .remove([...paths]);
  if (error) throw error;
}

/**
 * Delete the signed-in account: the delete_my_account RPC removes owned
 * matches (events cascade) and the auth user in one transaction. Returns the
 * deleted match ids so the caller can clear this device's copies.
 */
export async function deleteMyAccount(
  supabase: SyncSupabaseClient,
  userId: string
): Promise<string[]> {
  // Read first: afterwards there is no row to find them by.
  const { data: owned, error } = await supabase
    .from('matches')
    .select('id')
    .eq('owner_id', userId);
  if (error) throw error;
  const avatarPaths = await listAvatarPaths(supabase, userId).catch(
    (): string[] => []
  );

  // Idempotent, so a retry after a lost response still reaches the cleanup.
  const { error: rpcError } = await supabase.rpc('delete_my_account');
  if (rpcError) throw rpcError;

  // After the RPC, so a failed deletion never leaves a live account pointing
  // at a removed photo. Storage rejects SQL deletes, hence the client.
  await removeAvatars(supabase, avatarPaths).catch((cleanupError: unknown) =>
    console.warn('[account] avatar cleanup', cleanupError)
  );
  return owned.map((row) => row.id);
}
