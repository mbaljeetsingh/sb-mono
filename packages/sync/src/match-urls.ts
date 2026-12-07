// The URLs a match is shared by, built in one place. Callers pass the public
// web origin (the web's publicOrigin(), the Expo app's env): inside a native
// app the page origin is the phone itself, and these URLs end up in OBS, QR
// codes and messages.

export type MatchUrls = {
  hub: string;
  control: string;
  overlay: string;
  scoreboard: string;
};

/**
 * Per-match URLs. `hub` is the match page, which a spectator sees read-only.
 * `control` opens the same page as a scorer on another phone: with the
 * write token (`?wt=`) on an owned match, or `?score=1` on an open one
 * (not a secret: an open match lets anyone with its URL score). No other link
 * carries the token. Themes live on the match row, so no `?theme=` either.
 */
export function matchUrls(
  origin: string,
  matchId: string,
  { writeToken }: { writeToken?: string | null } = {}
): MatchUrls {
  const base = `${origin}/m/${encodeURIComponent(matchId)}`;
  const invite = writeToken
    ? `?wt=${encodeURIComponent(writeToken)}`
    : '?score=1';
  return {
    hub: base,
    control: `${base}${invite}`,
    overlay: `${base}/overlay`,
    scoreboard: `${base}/scoreboard`,
  };
}

/** A dynamic URL's OBS link. */
export function dynamicUrls(origin: string, dynamicId: string) {
  const base = `${origin}/d/${encodeURIComponent(dynamicId)}`;
  return { overlay: `${base}/overlay` };
}
