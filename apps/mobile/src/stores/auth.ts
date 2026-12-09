import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { watchDeviceClaims } from '@sb/sync';

import { toast } from '@/components/toast';
import {
  fetchProfile,
  updateProfile as saveProfile,
  type UserProfile,
} from '@/data/profile';
import { queryClient } from '@/data/query-client';
import { queryKeys } from '@/data/query-keys';
import { supabase } from '@/data/supabase';
import { syncClient } from '@/data/sync';
import { env } from '@/env';

// Signed-in state for the app, the same store as the web's (stores/auth.ts
// there). Signing in is optional (anonymous scoring is the product), so a
// null user is a normal, complete state. The session is known as soon as
// the Keychain has been read; the profile row follows over the network.
// No role or permissions: nothing on the phone gates on them yet.

export type { UserProfile };

type AuthState = {
  /** 'loading' until the stored session has been read once. */
  status: 'loading' | 'ready';
  user: User | null;
  profile: UserProfile | null;
};

const signedOut = {
  user: null,
  profile: null,
} satisfies Omit<AuthState, 'status'>;

export const useAuthStore = create<AuthState>()(() => ({
  status: 'loading',
  ...signedOut,
}));

export const useIsAuthenticated = () =>
  useAuthStore((state) => state.user !== null);

// --- Session -> state -------------------------------------------------------

let generation = 0;

async function loadProfile(userId: string, current: number) {
  try {
    const profile = await fetchProfile(userId);
    if (current === generation) useAuthStore.setState({ profile });
  } catch (error: unknown) {
    // A failed refresh keeps what we had (a new user starts from null).
    console.warn('[auth] profile fetch', error);
  }
}

function applySession(
  session: Session | null,
  { reload = false } = {}
): Promise<void> {
  const previous = useAuthStore.getState();
  const user = session?.user ?? null;

  if (!user) {
    generation += 1;
    useAuthStore.setState({ status: 'ready', ...signedOut });
    // Cached server data was fetched as the previous user.
    if (previous.user) queryClient.clear();
    return Promise.resolve();
  }

  const isNewUser = previous.user?.id !== user.id;
  useAuthStore.setState({
    status: 'ready',
    user,
    ...(isNewUser ? { profile: null } : {}),
  });
  if (!isNewUser && !reload) return Promise.resolve();
  generation += 1;
  return loadProfile(user.id, generation);
}

// Give the account the anonymous matches created on this phone (it holds
// their owner keys): at sign-in and at launch with a saved session; a
// failed claim is retried (backoff, reconnect, token refresh).
const deviceClaims = watchDeviceClaims(syncClient, {
  currentUserId: () => useAuthStore.getState().user?.id ?? null,
  onClaimed: (claimed) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.matches.all });
    toast(
      claimed === 1
        ? 'Claimed 1 match from this phone'
        : `Claimed ${claimed} matches from this phone`
    );
  },
});

function onAuthStateChange(event: AuthChangeEvent, session: Session | null) {
  void applySession(session, { reload: event === 'USER_UPDATED' });
  if (event === 'SIGNED_IN' && session) void deviceClaims.claimNow();
  // A claim that failed on an expired token goes through once it's fresh.
  if (event === 'TOKEN_REFRESHED') void deviceClaims.retryIfFailed();
}

async function readSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) console.warn('[auth] session read', error);
  return data.session;
}

let initialized: Promise<void> | null = null;

/**
 * Read the stored session and start listening. Idempotent; the root layout
 * calls it at startup. Resolves before the profile arrives.
 */
export function initAuth(): Promise<void> {
  initialized ??= (async () => {
    supabase.auth.onAuthStateChange((event, session) => {
      // Supabase holds its auth lock while listeners run, and every query
      // awaits that lock for the token, so the work starts after it.
      setTimeout(() => onAuthStateChange(event, session), 0);
    });
    // Pick up profile changes made elsewhere (the web) on coming back.
    AppState.addEventListener('change', (state) => {
      if (state === 'active' && useAuthStore.getState().user) {
        refreshAuth().catch((error: unknown) =>
          console.warn('[auth] refresh', error)
        );
      }
    });
    try {
      await applySession(await readSession());
    } catch (error: unknown) {
      console.warn('[auth] session read', error);
      useAuthStore.setState({ status: 'ready' });
    }
    if (useAuthStore.getState().user) void deviceClaims.claimNow();
  })();
  return initialized;
}

/** Re-read the session and profile. */
export async function refreshAuth(): Promise<void> {
  await applySession(await readSession(), { reload: true });
}

// --- Actions -----------------------------------------------------------------

export async function signInWithPassword(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  // Signed in before the caller navigates back, so the screen it lands on
  // already shows the account.
  await applySession(data.session, { reload: true });
}

/** The confirmation link opens the web app, which finishes the sign-up;
 *  the person then signs in here. */
export async function signUp({
  email,
  password,
  displayName,
}: {
  email: string;
  password: string;
  displayName?: string;
}) {
  const { error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: `${env.publicOrigin}/auth/callback`,
      data: displayName ? { display_name: displayName } : undefined,
    },
  });
  if (error) throw error;
}

export async function updateProfile(
  patch: Partial<Pick<UserProfile, 'display_name'>>
) {
  const userId = useAuthStore.getState().user?.id;
  if (!userId) throw new Error('Not signed in');
  const profile = await saveProfile(userId, patch);
  useAuthStore.setState({ profile });
}

/**
 * Sign out and clear local state. `scope: 'local'` only drops this device's
 * session, for when the server-side one is already gone (account deletion).
 */
export async function signOut({
  scope = 'global',
}: { scope?: 'global' | 'local' } = {}) {
  const { error } = await supabase.auth.signOut({ scope });
  if (error) console.warn('[auth] sign-out', error);
  await applySession(null);
}

/** A Supabase or network error as a sentence for the form. */
export const authErrorMessage = (error: unknown): string =>
  error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Try again.';
