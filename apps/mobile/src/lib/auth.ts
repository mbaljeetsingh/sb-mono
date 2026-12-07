import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';

import { fetchProfile, updateProfile, type UserProfile } from '@/data/profile';
import { supabase } from '@/data/supabase';
import { env } from '@/env';

// Signed-in state for the app, the native counterpart of the web's auth
// store. Signing in is optional (anonymous scoring is the product), so a
// null user is a normal, complete state. The session is known as soon as
// the Keychain has been read; the profile row follows over the network.

export type { UserProfile };

type AuthState = {
  /** 'loading' until the stored session has been read once. */
  status: 'loading' | 'ready';
  user: User | null;
  profile: UserProfile | null;
};

let state: AuthState = { status: 'loading', user: null, profile: null };
const listeners = new Set<() => void>();
const signInListeners = new Set<(userId: string) => void>();
let generation = 0;

const setState = (patch: Partial<AuthState>) => {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
};

async function loadProfile(userId: string, current: number) {
  try {
    const profile = await fetchProfile(userId);
    if (current === generation) setState({ profile });
  } catch (error: unknown) {
    console.warn('[auth] profile fetch', error);
  }
}

function applySession(session: Session | null) {
  const user = session?.user ?? null;
  const isNewUser = user?.id !== state.user?.id;
  setState({
    status: 'ready',
    user,
    ...(isNewUser ? { profile: null } : {}),
  });
  if (user && isNewUser) {
    generation += 1;
    void loadProfile(user.id, generation);
  }
}

function onChange(event: AuthChangeEvent, session: Session | null) {
  applySession(session);
  if (event === 'SIGNED_IN' && session) {
    for (const listener of signInListeners) listener(session.user.id);
  }
}

// Supabase holds its auth lock while listeners run, and every query awaits
// that lock for the token, so the work starts after it.
supabase.auth.onAuthStateChange((event, session) => {
  setTimeout(() => onChange(event, session), 0);
});
supabase.auth
  .getSession()
  .then(({ data }) => applySession(data.session))
  .catch((error: unknown) => {
    console.warn('[auth] session read', error);
    setState({ status: 'ready' });
  });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, () => state);
}

/** Runs on every sign-in (claiming this device's matches). */
export function onSignedIn(listener: (userId: string) => void) {
  signInListeners.add(listener);
  return () => {
    signInListeners.delete(listener);
  };
}

export async function signInWithPassword(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
}

/** The confirmation link opens the web app, which finishes the sign-up;
 *  the person then signs in here. */
export async function signUp(input: {
  email: string;
  password: string;
  displayName?: string;
}) {
  const { error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: `${env.publicOrigin}/auth/callback`,
      data: input.displayName ? { display_name: input.displayName } : undefined,
    },
  });
  if (error) throw error;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) console.warn('[auth] sign-out', error);
  applySession(null);
}

export async function saveDisplayName(displayName: string) {
  const userId = state.user?.id;
  if (!userId) throw new Error('Not signed in');
  const profile = await updateProfile(userId, {
    display_name: displayName.trim() || null,
  });
  setState({ profile });
}

/** A Supabase or network error as a sentence for the form. */
export const authErrorMessage = (error: unknown): string =>
  error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Try again.';
