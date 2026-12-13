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
import { forgetStoredSession, supabase } from '@/data/supabase';
import { syncClient } from '@/data/sync';
import { isGranted, safeRedirect } from '@/lib/access';
import { type AppRole, readRoleFromJwt } from '@/lib/jwt';
import {
  type AuthChangeEvent,
  isAuthRetryableFetchError,
  type Session,
  type User,
} from '@supabase/supabase-js';
import { create } from 'zustand';
import { publicOrigin } from '@/lib/native';
import { forgetAccount, readSavedAccount, saveAccount } from './saved-account';

// Signed-in state for the whole app. Signing in is optional (anonymous
// scoring is the product), so `user === null` is a normal, complete state.
//
// Two stages: the session (and the role, read from its JWT) is known as soon
// as the stored session has been read, which is local and fast; the profile
// row and the permission list load after it over the network. Route guards
// only wait for what they need.
//
// Offline the stored session often can't be read (its token lasts an hour
// and refreshing it needs the network). The account last signed in on this
// device shows then (saved-account.ts), with its saved pages; only the
// server's word that the session is gone signs the device out.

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

// Kept for a start without a connection. Only a signed-in state is written;
// signing out forgets it (applySession).
useAuthStore.subscribe(({ user, profile, role, permissions }) => {
  if (user) saveAccount({ user, profile, role, permissions });
});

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
// The account shown is the saved one, its session not read yet: its profile
// and permissions are as last saved, and load again when the session is in.
let isShowingSaved = false;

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
    isShowingSaved = false;
    useAuthStore.setState({ status: 'ready', ...signedOut });
    forgetAccount();
    // Cached server data was fetched as the previous user. (The copy kept
    // on the device follows the cache, and is dropped on the next start if
    // this tab closes first: query-persist.)
    if (previous.user) queryClient.clear();
    detailsLoaded = Promise.resolve();
    return detailsLoaded;
  }

  const role = readRoleFromJwt(session?.access_token);
  const isNewUser = previous.user?.id !== user.id;
  // Another account's pages aren't this one's to see.
  if (previous.user && isNewUser) queryClient.clear();
  useAuthStore.setState({
    status: 'ready',
    user,
    role,
    ...(isNewUser ? { profile: null, permissions: [] } : {}),
  });
  if (isNewUser || reload || role !== previous.role || isShowingSaved) {
    isShowingSaved = false;
    generation += 1;
    detailsLoaded = loadDetails(user.id, role, generation);
  }
  return detailsLoaded;
}

/**
 * The session can't be checked for now (offline, or its refresh isn't
 * getting through): whoever is shown stays, else the account last signed in
 * here. Nothing is forgotten; that takes the server's word.
 */
function showSavedAccount(): void {
  if (useAuthStore.getState().user) return;
  const saved = readSavedAccount();
  isShowingSaved = saved !== null;
  useAuthStore.setState({ status: 'ready', ...(saved ?? signedOut) });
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

// A sign-out the server couldn't be told of. The session has left this
// device, but a token refresh that was already on its way puts it back if
// the connection returns in time: that one is signed out again.
let isSignOutOwed = false;

function onAuthStateChange(event: AuthChangeEvent, session: Session | null) {
  // The stored session as read at start: initAuth reads it itself, and here
  // "none" can also mean it couldn't be checked.
  if (event === 'INITIAL_SESSION') return;
  if (isSignOutOwed && session && event === 'TOKEN_REFRESHED') {
    void signOut();
    return;
  }
  if (event === 'SIGNED_IN') isSignOutOwed = false;
  void applySession(session, { reload: event === 'USER_UPDATED' });
  if (event === 'SIGNED_IN' && session) void deviceClaims.claimNow();
  // A claim that failed on an expired token goes through once it's fresh.
  if (event === 'TOKEN_REFRESHED') void deviceClaims.retryIfFailed();
}

/**
 * The stored session, or null when there is none. `undefined` when it
 * couldn't be checked: its token has expired and the refresh didn't reach
 * the server. That is not signed out: the session is still stored, and is
 * refreshed when the device is back online.
 */
async function readSession(): Promise<Session | null | undefined> {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      console.warn('[auth] session read', error);
      if (isAuthRetryableFetchError(error)) return undefined;
    }
    // The stored session keeps the user as it was at sign-in, so while an
    // email change waits, refresh it: the change may have been confirmed in
    // a mail app or on another device.
    if (!data.session?.user.new_email) return data.session;
    const refreshed = await supabase.auth.refreshSession();
    if (refreshed.error)
      console.warn('[auth] session refresh', refreshed.error);
    return refreshed.data.session ?? data.session;
  } catch (error: unknown) {
    console.warn('[auth] session read', error);
    return undefined;
  }
}

/** How long a start waits for the stored session before it shows the
 *  account last signed in here meanwhile. */
const SESSION_WAIT_MS = 3_000;
const SLOW = Symbol('slow');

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
    const claim = () => {
      if (useAuthStore.getState().user) void deviceClaims.claimNow();
    };
    const reading = readSession();
    // With an account saved here, don't hold the app for the session:
    // offline it shows at once, and online after a short wait (an expired
    // token on a bad connection takes half a minute to give up). The
    // session's answer follows either way.
    const hasSaved = readSavedAccount() !== null;
    const wait = syncClient.connectivity.isOnline() ? SESSION_WAIT_MS : 0;
    const first = hasSaved
      ? await Promise.race([
          reading,
          new Promise<typeof SLOW>((resolve) => {
            window.setTimeout(() => resolve(SLOW), wait);
          }),
        ])
      : await reading;
    if (first === SLOW) {
      showSavedAccount();
      void reading.then(async (session) => {
        if (session !== undefined) await applySession(session);
        claim();
      });
      return;
    }
    if (first === undefined) showSavedAccount();
    else await applySession(first);
    claim();
  })();
  return initialized;
}

/** Resolves once the current user's profile and permissions are loaded. */
export const authDetailsLoaded = (): Promise<void> => detailsLoaded;

/** Re-read the session, profile and permissions. */
export async function refreshAuth(): Promise<void> {
  const session = await readSession();
  // Couldn't be checked: as it is, until it can.
  if (session === undefined) return;
  await applySession(session, { reload: true });
}

// --- Actions -----------------------------------------------------------------

export async function signInWithPassword(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  isSignOutOwed = false;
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
 *
 * Signed out here means out, with or without a connection. When the server
 * can't be told, the session is removed from this device all the same (the
 * server's copy then lasts until it expires): on a shared tablet the account
 * must not come back with the next reload.
 */
export async function signOut({
  scope = 'global',
}: { scope?: 'global' | 'local' } = {}) {
  // Offline the call can't reach the server, and with an expired token it
  // would first spend half a minute trying to refresh it.
  const error = syncClient.connectivity.isOnline()
    ? (await supabase.auth.signOut({ scope })).error
    : new Error('offline');
  isSignOutOwed = error !== null;
  if (error) {
    console.warn('[auth] sign-out', error);
    forgetStoredSession();
  }
  await applySession(null);
}
