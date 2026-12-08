import { useMatchRow } from '@sb/sync/react';

import { matchLinks } from '@/lib/match-links';

/**
 * The hand-over link: this match's page with the scorer key (`?wt=`), minted
 * on first use. Owner only. Resetting the key revokes every link handed out
 * so far. Same rules as the web's.
 */
export function useScoringLink(matchId: string) {
  const { access, scorerKey } = useMatchRow(matchId);
  return {
    canHandOver: access.isOwner,
    ensureLink: async () => matchLinks(matchId, await scorerKey()).control,
    reset: async () => matchLinks(matchId, await scorerKey(true)).control,
  };
}
