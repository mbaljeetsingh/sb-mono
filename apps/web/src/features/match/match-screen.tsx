import { isTypedLog } from '@sb/engine';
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
import { useAuthStore } from '@/stores/auth';
import { MatchNotFoundScreen } from './match-not-found-screen';

/**
 * /m/$id, the one match page. The owner (signed in, on any device), the
 * device that created or scored the match, or one that presents a scorer
 * key gets the court; everyone else the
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
  const { state, loaded, events } = useMatchState(matchId);
  const [isWatching, setWatching] = useState(false);
  const isLandscape = useMediaQuery(LANDSCAPE);
  const isAdmin = useAuthStore((s) => s.role === 'admin');
  // null until the log loads: a match already over when the page opens shows
  // its result; one that ends here waits for Finish.
  const [isResultOpen, setResultOpen] = useState<boolean | null>(null);
  // A typed-in result stopped early (a club's 1–1) is over though nobody
  // won it. A played match follows its log: a failed write clearing
  // ended_at after an undo mustn't freeze viewers on the result.
  const isOver = state.matchOver || (row.isEnded && isTypedLog(events));
  if (loaded && row.loaded && isResultOpen === null) setResultOpen(isOver);

  if (row.deleted || row.status === 'missing') {
    return <MatchNotFoundScreen reason={row.deleted ? 'deleted' : 'bad'} />;
  }
  const isAsked = !!presentedToken;
  const isScoredHere = scored.data === true;
  // No flash of the wrong view while IndexedDB and the row answer. A device
  // that scored here doesn't wait for the network (offline scoring).
  if (!isAsked && (scored.isPending || (!isScoredHere && !row.loaded))) {
    return <div className="fixed inset-0 bg-background" aria-busy="true" />;
  }
  const isScorer =
    (isAsked || isScoredHere || row.access.isOwner) && !isWatching;

  const scoreHere = async () => {
    await claimMatchHere(client, matchId);
    queryClient.setQueryData(queryKeys.device.scoredHere(matchId), true);
    setWatching(false);
    setResultOpen(false);
  };

  const onScoreHere = row.access.canScore ? scoreHere : undefined;
  // Watched till the end, the result takes the board's place and stays,
  // whichever way the phone is turned from here. A TV keeps its board.
  if (isOver && !isScorer && !isLandscape && isResultOpen === false) {
    setResultOpen(true);
  }
  // An admin's result page has the match's video, which a phone is turned
  // on its side to watch. Before the log loads, the row says if it's over.
  const isVideoPage =
    isAdmin &&
    !isTypedLog(events) &&
    (isResultOpen === null ? row.isEnded : isResultOpen && isOver);
  if (!isScorer && isLandscape && !isVideoPage) {
    return <WatchTv matchId={matchId} onScoreHere={onScoreHere} />;
  }
  // Nothing until the log and row are read: the court or the board would
  // show for a moment before a finished match's result. Not on the device
  // that scored here, whose court mustn't wait for the network.
  if (!loaded && !isScoredHere) {
    return <div className="fixed inset-0 bg-background" aria-busy="true" />;
  }
  // Until it's settled (the row may still be on its way), the result shows
  // when the match is over.
  if (isOver && (!isScorer || (isResultOpen ?? true))) {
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
