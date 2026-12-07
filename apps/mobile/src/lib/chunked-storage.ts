/** What expo-secure-store offers (a Map-backed fake in tests). */
export interface SecureBackend {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

/** The storage shape supabase-js accepts for its session. */
export interface AsyncStringStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * Code points per chunk. The Keychain / Keystore entry is warned about above
 * 2048 bytes, and a code point is at most 4 bytes of UTF-8, so 500 stays under
 * it whatever the session's user metadata holds. Splitting by code point, not
 * UTF-16 unit, never cuts a surrogate pair in two.
 */
export const CHUNK_SIZE = 500;

/** SecureStore keys allow only [A-Za-z0-9._-]. */
export const secureKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

/**
 * Secure storage for values larger than one SecureStore entry (a Supabase
 * session with its refresh token and user object runs to several KB). The
 * value is split over `<key>.0`, `<key>.1`…, and `<key>.n` holds the
 * count. The count is written last, so a reader never sees a count that runs
 * past the chunks written; leftover chunks of a longer old value are removed.
 */
export const createChunkedStorage = (
  backend: SecureBackend,
  chunkSize = CHUNK_SIZE
): AsyncStringStorage => {
  const countOf = async (base: string) => {
    const raw = await backend.getItemAsync(`${base}.n`);
    const n = raw === null ? Number.NaN : Number(raw);
    return Number.isInteger(n) && n >= 0 ? n : null;
  };

  return {
    async getItem(key) {
      const base = secureKey(key);
      const count = await countOf(base);
      if (count === null) return null;
      let value = '';
      for (let i = 0; i < count; i++) {
        const part = await backend.getItemAsync(`${base}.${i}`);
        if (part === null) return null;
        value += part;
      }
      return value;
    },
    async setItem(key, value) {
      const base = secureKey(key);
      const previous = (await countOf(base)) ?? 0;
      const points = Array.from(value);
      const chunks: string[] = [];
      for (let i = 0; i < points.length; i += chunkSize)
        chunks.push(points.slice(i, i + chunkSize).join(''));
      for (const [i, chunk] of chunks.entries())
        await backend.setItemAsync(`${base}.${i}`, chunk);
      await backend.setItemAsync(`${base}.n`, String(chunks.length));
      for (let i = chunks.length; i < previous; i++)
        await backend.deleteItemAsync(`${base}.${i}`);
    },
    async removeItem(key) {
      const base = secureKey(key);
      const count = (await countOf(base)) ?? 0;
      await backend.deleteItemAsync(`${base}.n`);
      for (let i = 0; i < count; i++)
        await backend.deleteItemAsync(`${base}.${i}`);
    },
  };
};
