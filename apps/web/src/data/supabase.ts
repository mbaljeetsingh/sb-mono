import type { Database } from '@sb/shared';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/env';

// The one Supabase client. PKCE (a magic link or OAuth return carries a `code`
// the client exchanges itself on load) and a localStorage session, which
// survives a cold start in the native shell where cookies on capacitor://
// do not.
export const supabase = createClient<Database>(
  env.supabaseUrl,
  env.supabaseKey,
  {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: window.localStorage,
    },
  }
);

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
