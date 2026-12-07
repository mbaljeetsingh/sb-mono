import { useMatchRow, useMatchState } from '@sb/sync/react';
import { useState } from 'react';
import { View } from 'react-native';

import { ControlScreen } from '@/features/control/control-screen';
import { ResultScreen } from '@/features/result/result-screen';
import { ViewerScreen } from '@/features/viewer/viewer-screen';
import { presentedToken as rememberToken } from '@/lib/presented-token';
import { MatchNotFound } from './match-not-found';
import { MatchSheet } from './match-sheet';
import { useScoredHere } from './use-scored-here';

/**
 * /m/[id], the one match screen, gated like the web's: the device that
 * created or scored the match, or that holds a co-scorer token (`?wt=`) or
 * the hand-over link (`?score=1`), gets the court; everyone else watches.
 * Once the match is over it shows the result, except on a scorer's court
 * mid-finish: the game-end guard keeps Undo there until the scorer taps
 * Finish.
 */
export function MatchScreen({
  matchId,
  writeToken,
  isScoreRequested = false,
}: {
  matchId: string;
  writeToken?: string;
  /** `?score=1`: the hand-over link of an open match. */
  isScoreRequested?: boolean;
}) {
  const token = rememberToken(matchId, writeToken);
  const scored = useScoredHere(matchId);
  const row = useMatchRow(matchId, { presentedToken: token });
  const { state, loaded } = useMatchState(matchId);
  const [isWatching, setWatching] = useState(false);
  // null until the log loads: a match already over when the screen opens
  // shows its result; one that ends here waits for Finish.
  const [isResultOpen, setResultOpen] = useState<boolean | null>(null);
  if (loaded && isResultOpen === null) setResultOpen(state.matchOver);

  if (row.deleted || row.status === 'missing') {
    return <MatchNotFound isDeleted={row.deleted} />;
  }
  const isAsked = !!token || isScoreRequested;
  // No flash of the wrong view while the store answers.
  if (!isAsked && scored.isScored === null) {
    return (
      <View
        className="flex-1 bg-background"
        accessibilityState={{ busy: true }}
      />
    );
  }
  const isScorer = (isAsked || scored.isScored === true) && !isWatching;
  const scoreHere = async () => {
    await scored.claim();
    setWatching(false);
    setResultOpen(false);
  };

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
    return (
      <ViewerScreen
        matchId={matchId}
        onScoreHere={row.access.canScore ? scoreHere : undefined}
      />
    );
  }
  return (
    <ControlScreen
      matchId={matchId}
      presentedToken={token}
      onFinish={() => setResultOpen(true)}
      onWatch={() => setWatching(true)}
      renderMatchSheet={(isOpen, onClose) => (
        <MatchSheet matchId={matchId} isOpen={isOpen} onClose={onClose} />
      )}
    />
  );
}
