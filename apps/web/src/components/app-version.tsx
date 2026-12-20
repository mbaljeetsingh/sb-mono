import { useRouterState } from '@tanstack/react-router';
import { RefreshCw } from 'lucide-react';
import { restartIntoUpdate } from '@/app/live-update';
import { Button } from '@/components/ui/button';
import { isNative } from '@/lib/native';
import { useLiveUpdateStore } from '@/stores/live-update';

/**
 * The More sheet's version line. In the app it also says where live updates
 * stand: up to date, or a downloaded update waiting, with Update now. The short
 * bundle id changes with every update, while the version moves only on
 * releases.
 */
export function AppVersion() {
  const status = useLiveUpdateStore((state) => state.status);
  const bundleId = useLiveUpdateStore((state) => state.bundleId);
  // Never offered where the toast isn't (the court, overlays, render).
  const isHidden = useRouterState({
    select: (state) =>
      state.matches.some((match) => match.staticData.hidesUpdateToast),
  });
  const build = isNative && bundleId ? ` (${bundleId.slice(0, 7)})` : '';

  return (
    <div className="flex flex-col items-center gap-2 text-center text-xs text-fg-muted">
      <p>
        Scoreboard v{__APP_VERSION__}
        {build}
        {isNative && status === 'current' && ' · Up to date'}
        {isNative && status === 'ready' && ' · Update ready'}
      </p>
      {isNative && status === 'ready' && !isHidden && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void restartIntoUpdate()}
        >
          <RefreshCw data-icon="inline-start" />
          Update now
        </Button>
      )}
    </div>
  );
}
