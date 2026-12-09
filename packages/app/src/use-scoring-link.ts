import { matchUrls } from '@sb/sync';
import { useMatchRow } from '@sb/sync/react';
import { usePlatform } from './platform';

/**
 * The hand-over link: this match's page with the scorer key (`?wt=`), minted
 * on first use, on the public web origin. Owner only. Resetting the key
 * revokes every link handed out so far.
 */
export function useScoringLink(matchId: string) {
  const { publicOrigin } = usePlatform();
  const { access, scorerKey } = useMatchRow(matchId);
  const linkFor = (key: string) =>
    matchUrls(publicOrigin, matchId, { scorerKey: key }).control;
  return {
    canHandOver: access.isOwner,
    ensureLink: async () => linkFor(await scorerKey()),
    reset: async () => linkFor(await scorerKey(true)),
  };
}
