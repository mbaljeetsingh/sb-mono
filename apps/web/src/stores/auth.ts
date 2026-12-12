import { watchDeviceClaims } from '@sb/sync';
import { toast } from '@/components/ui/toast';
import {
  type AppPermission,
  type UserProfile,
  fetchMyPermissions,
  fetchProfile,
  updateProfile as saveProfile,
} from '@/data/profile';
import { queryClient } from '@/data/query-client';
import { queryKeys } from '@/data/query-keys';
import { supabase } from '@/data/supabase';
import { syncClient } from '@/data/sync';
import { isGranted, safeRedirect } from '@/lib/access';
import { type AppRole, readRoleFromJwt } from '@/lib/jwt';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { create } from 'zustand';
import { publicOrigin } from '@/lib/native';

// Signed-in state for the whole app. Signing in is optional (anonymous
// scoring is the product), so `user === null` is a normal, complete state.
//
// Two stages: the session (and the role, read from its JWT) is known as soon
// as the stored session has been read, which is local and fast; the profile
// row and the permission list load after it over the network. Route guards
// only wait for what they need.

export type { AppPermission, AppRole, UserProfile };

type AuthState = {
  /** 'loading' until the stored session has been read once. */
  status: 'loading' | 'ready';
  user: User | null;
  profile: UserProfile | null;
  /** From the `user_role` claim injected by custom_access_token_hook. */
  role: AppRole | null;
  permissions: AppPermission[];
};

const signedOut = {
  user: null,
  profile: null,
  role: null,
  permissions: [],
} satisfies Omit<AuthState, 'status'>;

export const useAuthStore = create<AuthState>()(() => ({
  status: 'loading',
  ...signedOut,
}));

export const useIsAuthenticated = () =>
  useAuthStore((state) => state.user !== null);

export const useHasPermission = (
  required: AppPermission | readonly AppPermission[]
) => useAuthStore((state) => isGranted(state.permissions, required));

export const useIsPro = () =>
  useAuthStore((state) => state.role === 'pro' || state.role === 'admin');

// --- Session -> state -------------------------------------------------------

let generation = 0;
let detailsLoaded: Promise<void> = Promise.resolve();

async function loadDetails(
  userId: string,
  role: AppRole | null,
  current: number
) {
  const [profile, permissions] = await Promise.allSettled([
    fetchProfile(userId),
    role ? fetchMyPermissions() : Promise.resolve([]),
  ]);
  if (current !== generation) return;
  if (profile.status === 'rejected')
    console.warn('[auth] profile fetch', profile.reason);
  if (permissions.status === 'rejected') {
    console.warn('[auth] permissions fetch', permissions.reason);
  }
  useAuthStore.setState({
    // A failed refresh keeps what we had rather than blanking the header or
    // dropping permissions (a new user already starts from empty).
    ...(profile.status === 'fulfilled' ? { profile: profile.value } : {}),
    ...(permissions.status === 'fulfilled'
      ? { permissions: permissions.value }
      : {}),
  });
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
    detailsLoaded = Promise.resolve();
    return detailsLoaded;
  }

  const role = readRoleFromJwt(session?.access_token);
  const isNewUser = previous.user?.id !== user.id;
  useAuthStore.setState({
    status: 'ready',
    user,
    role,
    ...(isNewUser ? { profile: null, permissions: [] } : {}),
  });
  if (isNewUser || reload || role !== previous.role) {
    generation += 1;
    detailsLoaded = loadDetails(user.id, role, generation);
  }
  return detailsLoaded;
}

// Give the account the anonymous matches created on this device (it holds
// their owner keys): at sign-in and at launch with a saved session; a
// failed claim is retried (backoff, reconnect, token refresh).
const deviceClaims = watchDeviceClaims(syncClient, {
  currentUserId: () => useAuthStore.getState().user?.id ?? null,
  onClaimed: (claimed) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.matches.all });
    toast.success(
      claimed === 1
        ? 'Claimed 1 match from this device'
        : `Claimed ${claimed} matches from this device`,
      {
        description:
          "They're now linked to your account and synced across devices.",
      }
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
  // The stored session keeps the user as it was at sign-in, so while an
  // email change waits, refresh it: the change may have been confirmed in a
  // mail app or on another device.
  if (!data.session?.user.new_email) return data.session;
  const refreshed = await supabase.auth.refreshSession();
  if (refreshed.error) console.warn('[auth] session refresh', refreshed.error);
  return refreshed.data.session ?? data.session;
}

let initialized: Promise<void> | null = null;

/**
 * Read the stored session and start listening. Idempotent: every navigation
 * awaits it, only the first does the work. Resolves before the profile and
 * permissions arrive; await `authDetailsLoaded()` for those.
 */
export function initAuth(): Promise<void> {
  initialized ??= (async () => {
    supabase.auth.onAuthStateChange((event, session) => {
      // Supabase holds its auth lock while listeners run, and every query
      // awaits that lock for the token, so work must start after it.
      window.setTimeout(() => onAuthStateChange(event, session), 0);
    });
    // Pick up role or profile changes made elsewhere when the tab returns.
    document.addEventListener('visibilitychange', () => {
      if (
        document.visibilityState === 'visible' &&
        useAuthStore.getState().user
      ) {
        void refreshAuth();
      }
    });
    await applySession(await readSession());
    if (useAuthStore.getState().user) void deviceClaims.claimNow();
  })();
  return initialized;
}

/** Resolves once the current user's profile and permissions are loaded. */
export const authDetailsLoaded = (): Promise<void> => detailsLoaded;

/** Re-read the session, profile and permissions. */
export async function refreshAuth(): Promise<void> {
  await applySession(await readSession(), { reload: true });
}

// --- Actions -----------------------------------------------------------------

export async function signInWithPassword(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  await applySession(data.session, { reload: true });
}

export async function signUp({
  email,
  password,
  displayName,
  redirect,
}: {
  email: string;
  password: string;
  displayName?: string;
  /** Where the confirmation link lands after signing in (an app path). */
  redirect?: string;
}) {
  const back = safeRedirect(redirect, '');
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${publicOrigin()}/auth/callback${back ? `?redirect=${encodeURIComponent(back)}` : ''}`,
      data: displayName ? { display_name: displayName } : undefined,
    },
  });
  if (error) throw error;
}

/**
 * Wired but not offered yet: the buttons stay disabled until social sign-in
 * ships, so enabling [auth.external.google] is the only change needed then.
 */
export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${publicOrigin()}/auth/callback` },
  });
  if (error) throw error;
}

export async function resetPassword(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${publicOrigin()}/auth/reset-password`,
  });
  if (error) throw error;
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export class WrongPasswordError extends Error {
  constructor() {
    super("That password isn't right");
    this.name = 'WrongPasswordError';
  }
}

/**
 * Move the account to a new address. Only the new address confirms (one
 * link, so a lost old inbox is no obstacle), so the current password is
 * asked first: an unlocked phone or a laptop left signed in isn't enough to
 * take the account. The check is the app's; the API doesn't require it.
 */
export async function changeEmail(email: string, password: string) {
  const current = useAuthStore.getState().user?.email;
  if (!current) throw new Error('Not signed in');
  const { error } = await supabase.auth.signInWithPassword({
    email: current,
    password,
  });
  if (error?.code === 'invalid_credentials') throw new WrongPasswordError();
  if (error) throw error;
  await sendEmailChange(email);
}

/**
 * Send the confirmation link to the new address, again too. Until it is
 * opened `user.new_email` holds the change and the old address signs in.
 */
export async function sendEmailChange(email: string) {
  const { error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: `${publicOrigin()}/auth/callback?next=/profile` }
  );
  if (error?.code === 'email_exists') {
    throw new Error('That email already has an account');
  }
  if (error) throw error;
}

export async function updateProfile(
  patch: Partial<Pick<UserProfile, 'display_name' | 'avatar_url'>>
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
