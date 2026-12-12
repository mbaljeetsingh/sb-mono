// Who may open which path. Anonymous scoring is the product (Option A), so
// most of the app is public; sign-in is optional and unlocks ownership,
// history and Pro features. Everything not listed here needs a session, so a
// new route is private until someone decides otherwise.

const PUBLIC_EXACT = new Set([
  '/',
  '/new',
  // Signed out it lists the matches scored on this device.
  '/history',
  // Signed out it explains clubs and lists the ones this device opened.
  '/clubs',
  // Linked from the store listings, so they must load signed out.
  '/privacy',
  '/terms',
  '/delete-account',
]);

const PUBLIC_PREFIXES = [
  '/auth/',
  // Match page, control and overlay: the free scorer.
  '/m/',
  // A club's page: its link is shared to the whole group, who don't sign in.
  '/c/',
  // Dev tooling (the theme gallery); its routes 404 outside `vite dev`.
  '/dev/',
  // "/d/" is deliberately absent: binding a dynamic URL needs an account. Its
  // overlay stays public through PUBLIC_SUFFIXES, and that split is
  // load-bearing: OBS's embedded browser is never signed in.
];

// Public in the app only: Profile shows Appearance, the legal pages and Sign
// in when signed out, as the app's settings screen. The web redirects.
const APP_PUBLIC_EXACT = new Set(['/profile']);

// Broadcast surfaces OBS opens: /m/x/overlay, /d/x/overlay.
const PUBLIC_SUFFIXES = ['/overlay'];

// Signed-in users are bounced off these. Not /auth/reset-password or
// /auth/callback: the code exchange signs the user in before those render.
const GUEST_ONLY = new Set([
  '/auth/signin',
  '/auth/signup',
  '/auth/forgot-password',
]);

// Static hosts 301 /privacy to /privacy/, so compare without the slash or the
// legal pages get gated.
export const normalizePath = (path: string): string =>
  path.length > 1 ? path.replace(/\/+$/, '') || '/' : path;

export function isPublicPath(rawPath: string): boolean {
  const path = normalizePath(rawPath);
  return (
    PUBLIC_EXACT.has(path) ||
    PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix)) ||
    PUBLIC_SUFFIXES.some((suffix) => path.endsWith(suffix))
  );
}

export const isGuestOnlyPath = (path: string): boolean =>
  GUEST_ONLY.has(normalizePath(path));

/**
 * A same-origin path to continue to after sign-in, or the fallback. The value
 * comes from the URL, so anything that could leave the app (`//evil.com`,
 * `/\\evil.com`, `https://…`) is refused.
 */
export function safeRedirect(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string' || !value.startsWith('/')) return fallback;
  if (value.startsWith('//') || value.startsWith('/\\')) return fallback;
  return value;
}

export type AccessDecision =
  | { kind: 'allow' }
  | { kind: 'home' }
  | { kind: 'signin'; redirect: string };

export function decideAccess({
  path,
  href,
  isAuthenticated,
  isNative = false,
}: {
  path: string;
  /** Path + search + hash, kept as the post-sign-in redirect. */
  href: string;
  isAuthenticated: boolean;
  /** In the Capacitor app, where a few more pages open signed out. */
  isNative?: boolean;
}): AccessDecision {
  if (isAuthenticated) {
    return isGuestOnlyPath(path) ? { kind: 'home' } : { kind: 'allow' };
  }
  if (isPublicPath(path)) return { kind: 'allow' };
  if (isNative && APP_PUBLIC_EXACT.has(normalizePath(path))) {
    return { kind: 'allow' };
  }
  return { kind: 'signin', redirect: href };
}

/** One permission, or any of several. */
export function isGranted(
  granted: readonly string[],
  required: string | readonly string[]
): boolean {
  const list: readonly string[] =
    typeof required === 'string' ? [required] : required;
  return list.some((permission) => granted.includes(permission));
}
