// The URLs a match is shared by, built in one place. Callers pass
// publicOrigin(): inside the native shell the page origin is the phone itself,
// and these URLs end up in OBS, QR codes and messages.

export type MatchUrls = {
  hub: string;
  control: string;
  overlay: string;
  scoreboard: string;
};

/**
 * Per-match URLs. A write token makes the control link a co-scorer invite
 * (`?wt=`); every other link is read-only and never carries it. Themes live
 * on the match row, so no `?theme=` either.
 */
export function matchUrls(
  origin: string,
  matchId: string,
  { writeToken }: { writeToken?: string | null } = {}
): MatchUrls {
  const base = `${origin}/m/${encodeURIComponent(matchId)}`;
  const invite = writeToken ? `?wt=${encodeURIComponent(writeToken)}` : '';
  return {
    hub: base,
    control: `${base}/control${invite}`,
    overlay: `${base}/overlay`,
    scoreboard: `${base}/scoreboard`,
  };
}

/** A dynamic URL's OBS link and its setup page. */
export function dynamicUrls(origin: string, dynamicId: string) {
  const base = `${origin}/d/${encodeURIComponent(dynamicId)}`;
  return { overlay: `${base}/overlay`, setup: base };
}
