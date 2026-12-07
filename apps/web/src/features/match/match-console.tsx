import { MatchPanel } from './match-panel';
import { OverlayPreview } from './overlay-preview';

/** The desktop console's right-hand panel: the live overlay over the match
 *  sheet's content. */
export function MatchConsole({
  matchId,
  onEvents,
}: {
  matchId: string;
  onEvents?: () => void;
}) {
  return (
    <aside
      aria-label="Stream and share"
      className="flex w-[22rem] shrink-0 flex-col gap-4 overflow-y-auto pr-1 [scrollbar-width:thin] xl:w-[26rem]"
    >
      <OverlayPreview matchId={matchId} />
      <MatchPanel matchId={matchId} onEvents={onEvents} />
    </aside>
  );
}
