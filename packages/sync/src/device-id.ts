import type { StringKv } from './storage/string-kv';

export const DEVICE_ID_KEY = 'sb:device-id';

/**
 * The stable per-device id (`sb:device-id`), stamped on every event and used
 * for the active-scorer lock. Read synchronously at startup and created
 * once; an unreadable value is replaced.
 */
export const loadDeviceId = (
  kv: Pick<StringKv, 'getString' | 'set'>,
  create: () => string
): string => {
  const raw = kv.getString(DEVICE_ID_KEY);
  if (raw !== undefined) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === 'string' && parsed) return parsed;
    } catch {
      // Unreadable: replace it below.
    }
  }
  const id = create();
  kv.set(DEVICE_ID_KEY, JSON.stringify(id));
  return id;
};
