import { useMatchRow, useMatchState } from '@sb/sync/react';
import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { summarizeMatch } from '@/lib/match-summary';
import { MatchLine } from './match-line';

/** What an OBS link shows right now, live, with the way to take it off. */
export function NowShowing({
  matchId,
  onClear,
}: {
  matchId: string | null;
  onClear: () => void;
}) {
  if (!matchId) {
    return (
      <p className="text-sm text-fg-muted">
        Nothing on air, so the overlay is transparent. Open a match and put it
        on air from its match sheet.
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
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-live">
          <span aria-hidden="true" className="size-2 rounded-full bg-live" />
          On air
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="-mr-2 h-9 px-3 text-fg-muted"
          onClick={onClear}
        >
          Take off air
        </Button>
      </div>
      <MatchLine
        teamA={meta.teamNames.a}
        teamB={meta.teamNames.b}
        summary={summary}
        themeId={theme.overlay}
      />
    </div>
  );
}
