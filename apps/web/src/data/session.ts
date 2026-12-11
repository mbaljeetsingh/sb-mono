import { supabase } from './supabase';

/**
 * Token refresh follows the app's foreground state in the Capacitor shell: a
 * suspended WebView's refresh timer can fire late or not at all, so the
 * session is refreshed on the way back instead (app/native-shell.ts).
 */
export function setSessionRefresh(isActive: boolean) {
  const run = isActive
    ? supabase.auth.startAutoRefresh()
    : supabase.auth.stopAutoRefresh();
  run.catch((error: unknown) => console.warn('session refresh:', error));
}
