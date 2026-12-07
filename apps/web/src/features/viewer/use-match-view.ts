import type { SideId } from '@sb/engine';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { useMemo } from 'react';
import { scoreLabel } from '@/features/control/control-derive';
import { matchDescription } from '@/features/match/match-description';
import { readStorage } from '@/hooks/use-local-storage';
import { sportIdFromPreset } from '@/lib/sports';

const key = (side: SideId) => (side === 'A' ? 'a' : 'b');

/** What the read-only pages (viewer, result) draw, from the row and the log.
 *  Reads only: never appends, so watching never marks a match scored here. */
export function useMatchView(matchId: string) {
  const row = useMatchRow(matchId);
  const match = useMatchState(matchId);
  const { state, config } = match;
  const { names, meta, format } = row;
  const sport = sportIdFromPreset(format.preset);
  const who = useMemo(() => {
    const team = (side: SideId) =>
      names.teamNames[key(side)]?.trim() || `Team ${side}`;
    const player = (side: SideId, slot: 1 | 2) =>
      names.players[`${key(side)}${slot}`]?.trim() || team(side);
    return { team, player };
  }, [names.teamNames, names.players]);
  const colorId = readStorage<Record<string, unknown>>('sb:court-color', {})?.[
    sport
  ];
  return {
    row,
    match,
    sport,
    who,
    description: matchDescription(sport, meta.isDoubles, config),
    courtLabel: meta.courtLabel.trim(),
    colorId: typeof colorId === 'string' ? colorId : undefined,
    scores: {
      a: String(scoreLabel(state, config, 'A')),
      b: String(scoreLabel(state, config, 'B')),
    },
  };
}

export type MatchView = ReturnType<typeof useMatchView>;
