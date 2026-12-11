import { matchDescription, standingLine } from '@sb/engine';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { FloorSheet } from '@/features/control/floor-sheet';
import { TeamsHeading } from '@/features/control/scoring-chrome';
import { sportIdFromPreset, sportLabel } from '@sb/sync';
import type { CourtColorPick } from './court-color-row';
import { MatchPanel } from './match-panel';

/** The match sheet over the court on phones and tablets. */
export function MatchSheet({
  matchId,
  open,
  onOpenChange,
  onCorrect,
  onEvents,
  onChangeEnds,
  onWatch,
  courtColor,
}: {
  matchId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCorrect?: () => void;
  onEvents?: () => void;
  onChangeEnds?: () => void;
  onWatch?: () => void;
  courtColor?: CourtColorPick;
}) {
  const { names, meta, format } = useMatchRow(matchId);
  const { state, config } = useMatchState(matchId);
  return (
    <FloorSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        <TeamsHeading
          as="span"
          a={names.teamNames.a}
          b={names.teamNames.b}
          className="block whitespace-normal"
        />
      }
      description={`${matchDescription(
        sportLabel(sportIdFromPreset(format.preset)),
        meta.isDoubles,
        config
      )} ${standingLine(state, config)}`}
    >
      {open && (
        <MatchPanel
          matchId={matchId}
          onCorrect={onCorrect}
          onEvents={onEvents}
          onChangeEnds={onChangeEnds}
          onWatch={onWatch}
          courtColor={courtColor}
        />
      )}
    </FloorSheet>
  );
}
