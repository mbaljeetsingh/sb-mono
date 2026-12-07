import { useMatchRow } from '@sb/sync/react';
import { matchUrls } from '@/lib/match-urls';
import { publicOrigin } from '@/lib/native';

/**
 * The control link to hand a co-scorer. An anonymous match is open to anyone
 * with the URL; on an owned match the owner's link carries the write token,
 * minted on first use. Rotating it revokes every link handed out so far.
 */
export function useScoringLink(matchId: string) {
  const { row, access, regenerateWriteToken } = useMatchRow(matchId);
  const token = access.isOwner ? (row?.write_token ?? null) : null;

  const linkFor = (writeToken: string | null) =>
    matchUrls(publicOrigin(), matchId, { writeToken }).control;

  /** The shareable link, minting the owner's token if there isn't one yet. */
  const ensureLink = async (): Promise<string> =>
    access.isOwner
      ? linkFor(token ?? (await regenerateWriteToken()))
      : linkFor(null);

  return {
    isOwner: access.isOwner,
    canRotate: access.isOwner && token !== null,
    ensureLink,
    rotate: regenerateWriteToken,
  };
}
