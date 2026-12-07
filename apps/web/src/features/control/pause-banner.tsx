import type { RacquetState, SideId } from '@sb/engine';
import { Button } from '@/components/ui/button';

// Timeouts and suspensions pause scoring, so they say so above the court.
export function PauseBanner({
  timeout,
  isSuspended,
  name,
  onEndTimeout,
}: {
  timeout: RacquetState['timeout'];
  isSuspended: boolean;
  name: (side: SideId) => string;
  onEndTimeout: () => void;
}) {
  return (
    <>
      {timeout && (
        <div className="flex items-center justify-between bg-warning-soft px-4 py-1.5 text-xs font-bold tracking-wider text-warning uppercase">
          <span>
            Timeout · {name(timeout.side)} · {timeout.kind}
          </span>
          <Button
            variant="link"
            size="xs"
            className="text-warning"
            onClick={onEndTimeout}
          >
            End
          </Button>
        </div>
      )}
      {isSuspended && (
        <div className="bg-danger-soft px-4 py-2 text-xs font-bold tracking-wider text-danger uppercase">
          Match suspended
        </div>
      )}
    </>
  );
}
