// The co-scorer token this app was handed for a match: `?wt=` on the deep
// link, kept for the app session (the web keeps it in sessionStorage,
// `sb:wt:{matchId}`) so it survives navigation that drops the query.

const tokens = new Map<string, string>();

export function presentedToken(
  matchId: string,
  fromUrl: string | undefined
): string | null {
  if (fromUrl) tokens.set(matchId, fromUrl);
  return fromUrl || tokens.get(matchId) || null;
}
