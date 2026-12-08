import type { CourtColorPick } from './court-color-row';
import { MatchPanel } from './match-panel';

/** The desktop console's right-hand panel: the match sheet's content. Undo,
 *  Correct score and Timeouts sit by the court instead. */
export function MatchConsole({
  matchId,
  courtColor,
  onChangeEnds,
}: {
  matchId: string;
  courtColor: CourtColorPick;
  onChangeEnds?: () => void;
}) {
  return (
    <aside
      aria-label="Match"
      className="flex w-[22rem] shrink-0 flex-col overflow-y-auto pr-1 [scrollbar-width:thin] xl:w-[26rem]"
    >
      <MatchPanel
        matchId={matchId}
        courtColor={courtColor}
        onChangeEnds={onChangeEnds}
        place="console"
      />
    </aside>
  );
}
