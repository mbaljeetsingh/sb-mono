import { AVATARS_BUCKET as BUCKET } from '@sb/sync';
import { supabase } from './supabase';

const PUBLIC_MARKER = `/object/public/${BUCKET}/`;

/**
 * Upload a profile photo and return its public URL. The previous photo, if it
 * lives in our bucket, is removed best-effort once the new one is up.
 */
export async function uploadAvatar(
  file: File,
  userId: string,
  currentUrl?: string | null
): Promise<string> {
  const extension = file.name.split('.').pop() || 'jpg';
  const path = `${userId}/avatar-${Date.now()}.${extension}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { cacheControl: '3600', upsert: false });
  if (error) throw error;

  const { publicUrl } = supabase.storage.from(BUCKET).getPublicUrl(path).data;

  const oldPath = currentUrl?.split(PUBLIC_MARKER)[1];
  if (oldPath) {
    void supabase.storage
      .from(BUCKET)
      .remove([oldPath])
      .catch((cleanupError: unknown) =>
        console.warn('[avatars] cleanup failed', cleanupError)
      );
  }

  return publicUrl;
}
