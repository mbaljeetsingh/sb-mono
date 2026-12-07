import type { MatchRowSnapshot } from './store';

// Who may score this match. Three legitimate write paths:
//   1. Anonymous match (owner_id IS NULL) — anyone with the URL.
//   2. The owner of an owned match — direct writes under RLS.
//   3. A co-scorer presenting the match's write token (`?wt=`) — writes go
//      through the SECURITY DEFINER RPCs, which re-check the token and refuse
//      once the match has ended.
// This is a UI gate; RLS and the RPCs enforce the real rules server-side.

export type WriteAccess = {
  isOwner: boolean;
  isAnonMatch: boolean;
  /** The presented token matches `matches.write_token`. Rotating the token
   *  flips this false on every open co-scorer tab (bounce them). */
  hasValidToken: boolean;
  /**
   * Optimistic while loading (don't bounce the legitimate owner before the
   * row arrives). Owners may score past match end (corrections); token holders
   * may not. A deleted row denies everyone.
   */
  canScore: boolean;
  /** May UPDATE the matches row directly (format, players, theme, ended_at). */
  canEditMatch: boolean;
  /** Pass to the event log: non-null only for token-path co-scorers. The owner
   *  gets null even if the URL carries a token, so their writes stay direct. */
  writeToken: string | null;
};

export const resolveWriteAccess = (
  snapshot: MatchRowSnapshot,
  presentedToken: string | null | undefined
): WriteAccess => {
  const { loaded, row, authUid, deleted, isEnded } = snapshot;
  // A missing row or a failed fetch reads as anonymous-open; the server
  // still enforces the real rules.
  const ownerId = row?.owner_id ?? null;
  const isAnonMatch = loaded && ownerId === null;
  const isOwner = !!authUid && !!ownerId && ownerId === authUid;
  const token = presentedToken || null;
  const hasValidToken =
    !!token && !!row?.write_token && token === row.write_token;
  let canScore = false;
  if (deleted) canScore = false;
  else if (!loaded) canScore = true;
  else if (isAnonMatch || isOwner) canScore = true;
  else canScore = hasValidToken && !isEnded;
  return {
    isOwner,
    isAnonMatch,
    hasValidToken,
    canScore,
    canEditMatch: isOwner || isAnonMatch,
    writeToken: isOwner || isAnonMatch || !hasValidToken ? null : token,
  };
};
