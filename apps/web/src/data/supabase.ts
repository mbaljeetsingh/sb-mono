import type { Database } from '@sb/shared';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/lib/env';

// The one Supabase client. PKCE (a magic link or OAuth return carries a `code`
// the client exchanges itself on load) and a localStorage session.
const isBrowser = typeof window !== 'undefined';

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
    },
  }
);

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
