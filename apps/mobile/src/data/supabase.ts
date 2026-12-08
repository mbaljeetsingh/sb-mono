/**
 * The app's Supabase client.
 *
 * - Session in the Keychain / Keystore (expo-secure-store), chunked because a
 *   session outgrows one entry (src/lib/chunked-storage.ts).
 * - PKCE, like the web: the OAuth / magic-link code comes back through the
 *   `scoreboard://` scheme and is exchanged here, never read from a URL hash.
 * - Token refresh runs only while the app is in the foreground: timers do not
 *   fire reliably in the background, so refreshing is stopped there and
 *   restarted (with an immediate check) on return.
 */
import type { Database } from '@sb/shared';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';

import { env } from '@/env';
import { createChunkedStorage } from '@/lib/chunked-storage';

export const supabase = createClient<Database>(
  env.supabaseUrl,
  env.supabaseKey,
  {
    auth: {
      storage: createChunkedStorage(SecureStore),
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  }
);

const warnRefresh = (error: unknown) =>
  console.warn('[auth] auto refresh', error);

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh().catch(warnRefresh);
  else supabase.auth.stopAutoRefresh().catch(warnRefresh);
});
