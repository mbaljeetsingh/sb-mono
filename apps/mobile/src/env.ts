/**
 * The only reader of process.env. Expo inlines EXPO_PUBLIC_* at bundle time,
 * and only for a literal `process.env.EXPO_PUBLIC_X`: destructuring or a
 * computed key reads undefined in the bundle.
 */
import { Platform } from 'react-native';

import { deviceSupabaseUrl } from '@/lib/dev-host';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  // Named here, rather than as an opaque network error three layers away.
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set (see apps/mobile/.env.example)'
  );
}

export const env = {
  supabaseUrl: deviceSupabaseUrl(url, Platform.OS),
  supabaseKey: key,
} as const;
