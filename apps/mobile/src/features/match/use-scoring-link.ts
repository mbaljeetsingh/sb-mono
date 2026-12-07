import { useMatchRow } from '@sb/sync/react';

import { matchLinks } from '@/lib/match-links';

/**
 * The link to hand a co-scorer. An anonymous match is open to anyone with
 * the URL, so it's the hand-over link (`?score=1`); on an owned match the
 * owner's link carries the write token, minted on first use. Rotating it
 * revokes every link handed out so far. Same rules as the web's.
 */
export function useScoringLink(matchId: string) {
  const { row, access, regenerateWriteToken } = useMatchRow(matchId);
  const token = access.isOwner ? (row?.write_token ?? null) : null;

  const ensureLink = async (): Promise<string> =>
    access.isOwner
      ? matchLinks(matchId, token ?? (await regenerateWriteToken())).control
      : matchLinks(matchId).control;

  return {
    isOwner: access.isOwner,
    canRotate: access.isOwner && token !== null,
    ensureLink,
    rotate: regenerateWriteToken,
  };
}
