import type { MatchView } from '@sb/app';
import type { SideId } from '@sb/engine';
import type { RallyShotsPatch } from '@sb/sync';
import { useSyncClient } from '@sb/sync/react';
import { useCallback, useMemo, useState } from 'react';
import { buildPlayedPoints } from '@/lib/played-points';

/** A rally whose shots were counted in the match's video. */
export type CountedRally = {
  /** Who won it. */
  side: SideId;
  /** Its game (or set), by its place in the match. */
  unit: number;
  /** About how many. */
  shots: number;
  score: { before: string; after: string };
};

const NONE: RallyShotsPatch = {};

/** The counted rallies, for the match's stats. More are shown on this page, and
 *  kept with the match where this device may change it. */
export function useCountedRallies(matchId: string, { row, match }: MatchView) {
  const { matchRows } = useSyncClient();
  const { rallyShots } = row;
  const { canEditMatch } = row.access;
  const [onThisPage, setOnThisPage] = useState(NONE);

  const keepShots = useCallback(
    (shots: RallyShotsPatch) => {
      setOnThisPage((before) => ({ ...before, ...shots }));
      if (!canEditMatch) return;
      matchRows
        .get(matchId)
        .updateRallyShots(shots)
        .catch((error: unknown) => console.warn('[result] keep shots', error));
    },
    [matchRows, matchId, canEditMatch]
  );

  const { events, preset, config } = match;
  const rallies = useMemo((): CountedRally[] => {
    const shotsOf = { ...rallyShots, ...onThisPage };
    if (Object.keys(shotsOf).length === 0) return [];
    return buildPlayedPoints(events, preset.reducer, config).flatMap(
      ({ id, side, gameIndex, scoreText }) => {
        const shots = shotsOf[id];
        return shots
          ? [{ side, unit: gameIndex, shots, score: scoreText }]
          : [];
      }
    );
  }, [rallyShots, onThisPage, events, preset.reducer, config]);

  return { rallies, keepShots };
}
