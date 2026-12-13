import type { Database } from '@sb/shared';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/lib/env';

// The one Supabase client. PKCE (a magic link or OAuth return carries a `code`
// the client exchanges itself on load) and a localStorage session.
const isBrowser = typeof window !== 'undefined';

/** Where the session is kept in localStorage. The client's own default,
 *  named here so sign-out can remove it when the server can't be reached. */
const AUTH_STORAGE_KEY = `sb-${new URL(env.supabaseUrl).hostname.split('.')[0]}-auth-token`;

export const supabase = createClient<Database>(
  env.supabaseUrl,
  env.supabaseKey,
  {
    auth: {
      flowType: 'pkce',
      // The server only renders the document shell and never signs in; off
      // there, the client also starts no refresh timer (Workers refuse
      // timers while modules load).
      persistSession: isBrowser,
      autoRefreshToken: isBrowser,
      detectSessionInUrl: isBrowser,
      storage: isBrowser ? window.localStorage : undefined,
      storageKey: AUTH_STORAGE_KEY,
    },
  }
);

/**
 * Remove the session from this device without the server. The client's own
 * sign-out tells the server first and keeps the session when it can't, so
 * offline it signs nobody out.
 */
export function forgetStoredSession(): void {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    window.localStorage.removeItem(`${AUTH_STORAGE_KEY}-code-verifier`);
  } catch (error: unknown) {
    console.warn('[auth] removing the stored session failed', error);
  }
}

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
