/**
 * Paths the native shell claims as Universal Links / App Links. Mirrors
 * public/.well-known/apple-app-site-association and the `autoVerify`
 * intent-filter in AndroidManifest.xml — change all three together. The
 * match page (`/m/{id}`, where `?wt=` hands over scoring) and the old
 * control and saved links, which the router redirects there with their
 * query; a club's page (`/c/{id}`, shared to its WhatsApp group); and the
 * app's own pages. Not claimed: the landing page (claiming it would leave
 * the website unreachable on a phone with the app), overlay links (OBS),
 * render, the legal pages and `/auth/*` (PKCE must finish in the browser
 * that started it).
 */
const DEEP_LINK_PATHS = [
  /^\/m\/[^/]+\/?$/,
  /^\/m\/[^/]+\/(control|saved)\/?$/,
  /^\/c\/[^/]+\/?$/,
  /^\/(new|clubs|history|profile)\/?$/,
];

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

/**
 * In-app route for a link pasted into the app, or null. The text may be a
 * whole WhatsApp message: the first of our links in it counts, with or without
 * its `https://`, and the punctuation a sentence leaves after it is dropped.
 */
export function pastedLinkRoute(text: string, appUrl: string): string | null {
  let host: string;
  try {
    host = new URL(appUrl).host;
  } catch {
    return null;
  }
  for (const word of text.split(/\s+/)) {
    const candidate = word.replace(/[.,;:!?)\]}>'"]+$/, '');
    if (!candidate) continue;
    const url = /^https?:\/\//i.test(candidate)
      ? candidate
      : candidate.toLowerCase().startsWith(`${host}/`)
        ? `https://${candidate}`
        : null;
    const route = url ? deepLinkRoute(url, appUrl) : null;
    if (route) return route;
  }
  return null;
}

/**
 * Content of Safari's Smart App Banner (`apple-itunes-app`). A link pasted
 * into the address bar never opens the app, so on a page the app would open
 * the banner's Open hands it the page's URL (`app-argument`, delivered as
 * `appUrlOpen`) and the app lands there; elsewhere Open just starts the app.
 * `search` is the router's parsed query: only plain values carry over.
 */
export function smartAppBanner(
  appId: string,
  appUrl: string,
  pathname: string,
  search: unknown
): string {
  const banner = `app-id=${appId}`;
  const query = new URLSearchParams();
  if (search && typeof search === 'object') {
    for (const [key, value] of Object.entries(search)) {
      if (['string', 'number', 'boolean'].includes(typeof value)) {
        query.set(key, String(value));
      }
    }
  }
  const qs = query.size ? `?${query}` : '';
  let url: string;
  try {
    // Index routes report `/m/{id}/`: give the app the URL as it's shared.
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    url = new URL(path + qs, appUrl).href;
  } catch {
    return banner;
  }
  return deepLinkRoute(url, appUrl) ? `${banner}, app-argument=${url}` : banner;
}
