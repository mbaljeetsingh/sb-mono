import { useMatchRow, useMatchState } from '@sb/sync/react';
import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { summarizeMatch } from '@/lib/match-summary';
import { MatchLine } from './match-line';

/** The match on air, live, with the way to take it off. */
export function NowShowing({
  matchId,
  onClear,
}: {
  matchId: string | null;
  onClear: () => void;
}) {
  if (!matchId) {
    return (
      <p className="rounded-md border-[1.5px] border-dashed border-border-strong bg-surface p-4 text-center text-sm text-fg-muted">
        Nothing bound: the overlay is transparent. Pick a match below.
      </p>
    );
  }
  return <BoundMatch matchId={matchId} onClear={onClear} />;
}

function BoundMatch({
  matchId,
  onClear,
}: {
  matchId: string;
  onClear: () => void;
}) {
  const { events } = useMatchState(matchId);
  const { meta, format, theme, row } = useMatchRow(matchId);
  const summary = useMemo(
    () =>
      summarizeMatch(
        {
          id: matchId,
          sport_preset: format.preset,
          config: { gamesToWin: format.gamesToWin },
          is_doubles: meta.isDoubles,
          ended_at: row?.ended_at,
        },
        events
      ),
    [matchId, format, meta.isDoubles, row?.ended_at, events]
  );
  return (
    <div className="flex items-start justify-between gap-3 rounded-md border-[1.5px] border-brand bg-surface p-3">
      <MatchLine
        teamA={meta.teamNames.a}
        teamB={meta.teamNames.b}
        summary={summary}
        themeId={theme.overlay}
      />
      <Button variant="link" size="sm" onClick={onClear}>
        Clear
      </Button>
    </div>
  );
}
