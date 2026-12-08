// The URLs a match is shared by, built in one place. Callers pass the public
// web origin (the web's publicOrigin(), the Expo app's env): inside a native
// app the page origin is the phone itself, and these URLs end up in OBS, QR
// codes and messages.

export type MatchUrls = {
  hub: string;
  control: string;
  overlay: string;
};

/**
 * Per-match URLs. The match id only lets you watch: `hub` (on a TV it's the
 * big board) and `overlay` are safe to share. `control` (the hand-over QR) carries the
 * scorer key (`?wt=`), the only link that lets someone score; built only
 * once the owner has minted it. Themes live on the match row, so no
 * `?theme=` either.
 */
export function matchUrls(
  origin: string,
  matchId: string,
  { scorerKey }: { scorerKey?: string | null } = {}
): MatchUrls {
  const base = `${origin}/m/${encodeURIComponent(matchId)}`;
  return {
    hub: base,
    control: scorerKey ? `${base}?wt=${encodeURIComponent(scorerKey)}` : base,
    overlay: `${base}/overlay`,
  };
}

/** A dynamic URL's OBS link. */
export function dynamicUrls(origin: string, dynamicId: string) {
  const base = `${origin}/d/${encodeURIComponent(dynamicId)}`;
  return { overlay: `${base}/overlay` };
}
