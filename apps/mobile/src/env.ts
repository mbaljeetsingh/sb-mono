/**
 * The only reader of process.env. Expo inlines EXPO_PUBLIC_* at bundle time,
 * and only for a literal `process.env.EXPO_PUBLIC_X`: destructuring or a
 * computed key reads undefined in the bundle.
 */
import { Platform } from 'react-native';

import { deviceSupabaseUrl } from '@/lib/dev-host';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// The public web app: the origin of every link that leaves the phone (watch,
// TV scoreboard, OBS overlay, co-scorer QR). Never the device itself.
const appUrl = process.env.EXPO_PUBLIC_APP_URL;

if (!url || !key || !appUrl) {
  // Named here, rather than as an opaque network error three layers away.
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY and EXPO_PUBLIC_APP_URL must be set (see apps/mobile/.env.example)'
  );
}

export const env = {
  supabaseUrl: deviceSupabaseUrl(url, Platform.OS),
  supabaseKey: key,
  publicOrigin: new URL(appUrl).origin,
} as const;
