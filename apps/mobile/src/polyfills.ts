/**
 * Web APIs the shared packages expect and Hermes lacks.
 *
 * - URL / URLSearchParams in full: supabase-js builds every request with them.
 * - crypto.getRandomValues: ulid's PRNG (event ids in @sb/sync, the device id)
 *   looks for `window.crypto` and throws without it.
 */
import 'react-native-url-polyfill/auto';

import { getRandomValues } from 'expo-crypto';

const scope = globalThis as { crypto?: Partial<Crypto> };
if (typeof scope.crypto?.getRandomValues !== 'function') {
  scope.crypto = {
    ...scope.crypto,
    getRandomValues: getRandomValues as Crypto['getRandomValues'],
  };
}
