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

/**
 * The role in a sign-in token that was sent to the server, once the token has
 * been checked: null for one that isn't genuine or has run out.
 */
export async function verifiedRole(token: string): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getClaims(token);
    const role: unknown = data?.claims.user_role;
    return typeof role === 'string' ? role : null;
  } catch {
    // Thrown for a token that has run out.
    return null;
  }
}
