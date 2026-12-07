import { env } from '@/env';
import { deepLinkRoute as matchDeepLink } from './deep-link';

/**
 * True in the Capacitor shell (apps/mobile-native). A build-time constant, not
 * Capacitor's runtime bridge check: the shell is a separate `--mode native`
 * bundle, so the build already knows, and every `if (isNative)` branch, with
 * the `@capacitor/*` dynamic imports behind it, drops out of the web bundle.
 */
export const isNative: boolean = __NATIVE__;

/**
 * Origin for URLs that leave this device: overlay / scoreboard / control
 * links, QR codes, auth email redirects.
 *
 * On web that's where the app is served. In the shell it is NOT: the page
 * origin is `capacitor://localhost` (iOS) or `https://localhost` (Android),
 * so an overlay link pasted into OBS would point at the streaming PC itself.
 * The shell bakes the public web app's origin instead (.env.native).
 */
export function publicOrigin(): string {
  if (isNative && env.publicAppUrl) return new URL(env.publicAppUrl).origin;
  return window.location.origin;
}

/** In-app route for an incoming Universal Link / App Link, or null. */
export function deepLinkRoute(raw: string): string | null {
  return env.publicAppUrl ? matchDeepLink(raw, env.publicAppUrl) : null;
}
