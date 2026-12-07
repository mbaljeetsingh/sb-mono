import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

// Dims the court and takes its taps when this device may not score right now.
// The score stays visible underneath, so a watcher still follows the match.

function Overlay({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/55 backdrop-blur-[1px]">
      <div className="flex max-w-[18rem] flex-col items-center gap-3 rounded-lg border border-border-strong bg-background/95 px-4 py-3 text-center shadow-xl">
        <span className="text-[11px] font-bold tracking-wider text-fg-muted uppercase">
          {title}
        </span>
        {children}
      </div>
    </div>
  );
}

/** Another device holds the active-scorer slot. */
export function TakeOverOverlay({ onClaim }: { onClaim: () => void }) {
  return (
    <Overlay title="Another device is scoring">
      <Button onClick={onClaim}>Score from this device</Button>
      <span className="text-[10px] text-fg-subtle">
        Taking over disables scoring on the other device until they reclaim it.
      </span>
    </Overlay>
  );
}

/** No write access: an owned match without a (valid) co-scorer link, or one
 *  that ended, which closes co-scorer links. */
export function ViewOnlyOverlay({ matchId }: { matchId: string }) {
  return (
    <Overlay title="View only">
      <span className="text-xs text-fg-muted">
        You don't have permission to score this match. Ask the owner for a
        co-scorer link.
      </span>
      <Button
        variant="outline"
        render={<Link to="/m/$id" params={{ id: matchId }} />}
      >
        Back to match
      </Button>
    </Overlay>
  );
}
