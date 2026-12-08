import { MatchPanel } from './match-panel';

/** The desktop console's right-hand panel: the match sheet's content, with
 *  the live overlay in its OBS card. */
export function MatchConsole({
  matchId,
  onEvents,
}: {
  matchId: string;
  onEvents?: () => void;
}) {
  return (
    <aside
      aria-label="Match"
      className="flex w-[22rem] shrink-0 flex-col overflow-y-auto pr-1 [scrollbar-width:thin] xl:w-[26rem]"
    >
      <MatchPanel matchId={matchId} onEvents={onEvents} place="console" />
    </aside>
  );
}
