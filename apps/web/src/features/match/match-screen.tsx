import { useMatchRow, useMatchState, useSyncClient } from '@sb/sync/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { queryKeys } from '@/data/query-keys';
import { claimMatchHere, scoredHereQuery } from '@/data/scored-here';
import { ControlScreen } from '@/features/control/control-screen';
import { ResultScreen } from '@/features/result/result-screen';
import { ViewerScreen } from '@/features/viewer/viewer-screen';
import { LANDSCAPE, WatchTv } from '@/features/viewer/watch-tv';
import { useMediaQuery } from '@/hooks/use-media-query';
import { usePresentedToken } from '@/hooks/use-presented-token';
import { MatchNotFoundScreen } from './match-not-found-screen';

/**
 * /m/$id, the one match page. The device that created or scored the match,
 * or that presents a scorer key, gets the court; everyone else the
 * read-only viewer, or the TV board on a landscape screen. Once the
 * match is over it shows the result (the TV keeps its board), except on a
 * scorer's court mid-finish: the game-end guard keeps Undo there until the
 * scorer taps Finish.
 */
export function MatchScreen({ matchId }: { matchId: string }) {
  const client = useSyncClient();
  const queryClient = useQueryClient();
  const presentedToken = usePresentedToken(matchId);
  const scored = useQuery(scoredHereQuery(client, matchId));
  const row = useMatchRow(matchId, { presentedToken });
  const { state, loaded } = useMatchState(matchId);
  const [isWatching, setWatching] = useState(false);
  const isLandscape = useMediaQuery(LANDSCAPE);
  // null until the log loads: a match already over when the page opens shows
  // its result; one that ends here waits for Finish.
  const [isResultOpen, setResultOpen] = useState<boolean | null>(null);
  if (loaded && isResultOpen === null) setResultOpen(state.matchOver);

  if (row.deleted || row.status === 'missing') {
    return <MatchNotFoundScreen reason={row.deleted ? 'deleted' : 'bad'} />;
  }
  const isAsked = !!presentedToken;
  // No flash of the wrong view while IndexedDB answers. The court doesn't
  // wait for the network (offline scoring); the viewer waits for the log.
  if (!isAsked && scored.isPending) {
    return <div className="fixed inset-0 bg-background" aria-busy="true" />;
  }
  const isScorer = (isAsked || scored.data === true) && !isWatching;

  const scoreHere = async () => {
    await claimMatchHere(client, matchId);
    queryClient.setQueryData(queryKeys.device.scoredHere(matchId), true);
    setWatching(false);
    setResultOpen(false);
  };

  const onScoreHere = row.access.canScore ? scoreHere : undefined;
  if (!isScorer && isLandscape) {
    return <WatchTv matchId={matchId} onScoreHere={onScoreHere} />;
  }
  if (loaded && state.matchOver && (!isScorer || isResultOpen)) {
    return (
      <ResultScreen
        matchId={matchId}
        onBackToCourt={
          isScorer && row.access.canScore
            ? () => setResultOpen(false)
            : undefined
        }
      />
    );
  }
  if (!isScorer) {
    return <ViewerScreen matchId={matchId} onScoreHere={onScoreHere} />;
  }
  return (
    <ControlScreen
      matchId={matchId}
      onFinish={() => setResultOpen(true)}
      onWatch={() => setWatching(true)}
    />
  );
}
