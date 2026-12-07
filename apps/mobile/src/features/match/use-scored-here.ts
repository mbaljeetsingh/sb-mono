import { useSyncClient } from '@sb/sync/react';
import { useEffect, useState } from 'react';

import { claimMatchHere, isScoredHere } from '@/lib/scored-here';

/** Whether this device created or scored the match (`sb:scored`), read once
 *  from the sync store; null while it answers. `claim` makes it ours. */
export function useScoredHere(matchId: string) {
  const client = useSyncClient();
  const [answer, setAnswer] = useState<{
    id: string;
    isScored: boolean;
  } | null>(null);
  useEffect(() => {
    let isCurrent = true;
    isScoredHere(client, matchId).then((isScored) => {
      if (isCurrent) setAnswer({ id: matchId, isScored });
    });
    return () => {
      isCurrent = false;
    };
  }, [client, matchId]);
  return {
    isScored: answer?.id === matchId ? answer.isScored : null,
    claim: async () => {
      await claimMatchHere(client, matchId);
      setAnswer({ id: matchId, isScored: true });
    },
  };
}
