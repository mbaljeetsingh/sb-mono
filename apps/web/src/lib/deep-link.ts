/**
 * Paths the native shell claims as Universal Links / App Links. Mirrors
 * public/.well-known/apple-app-site-association and the `autoVerify`
 * intent-filter in AndroidManifest.xml — change all three together. The
 * match page (`/m/{id}`, where `?wt=` hands over scoring) and the old
 * control link, which the router redirects there with its token. Overlay and
 * scoreboard links (OBS, venue TVs) and `/auth/*` (PKCE must finish in the
 * browser that started it) are deliberately not claimed.
 */
const DEEP_LINK_PATHS = [/^\/m\/[^/]+\/?$/, /^\/m\/[^/]+\/control\/?$/];

/**
 * In-app route for an incoming deep link, or null if it isn't one we handle.
 * The URL comes from outside the app, so only our own host and the claimed
 * paths get through.
 */
export function deepLinkRoute(raw: string, appUrl: string): string | null {
  let url: URL;
  let app: URL;
  try {
    url = new URL(raw);
    app = new URL(appUrl);
  } catch {
    return null;
  }
  if (url.host !== app.host) return null;
  if (!DEEP_LINK_PATHS.some((re) => re.test(url.pathname))) return null;
  return url.pathname + url.search + url.hash;
}
