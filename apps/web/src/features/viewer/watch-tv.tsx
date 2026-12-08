import { matchUrls } from '@sb/sync';
import { TvBoard } from '@sb/themes-react';
import { Maximize, Minimize, Share2, Smartphone } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { useThemeProps } from '@/features/broadcast/use-broadcast';
import { shareLink } from '@/features/match/share-link';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { publicOrigin } from '@/lib/native';
import { cn } from '@/lib/utils';

const IDLE_MS = 3000;

/** A venue TV, a laptop, a tablet or phone on its side: the board's shape.
 *  The width floor keeps a squat desktop window on the page. */
export const LANDSCAPE = '(orientation: landscape) and (min-width: 640px)';

/**
 * The watch link on a landscape screen (the venue TV, a laptop, a tablet or
 * phone on its side): the Chair board, full screen, with the screen kept on, and
 * still the board once the match is over. Its buttons show while the pointer
 * moves and keep out of the picture otherwise.
 */
export function WatchTv({
  matchId,
  onScoreHere,
}: {
  matchId: string;
  onScoreHere?: () => void;
}) {
  useWakeLock();
  const { props, loaded } = useThemeProps(matchId);
  const isActive = useIsPointerActive();
  const isFullscreen = useIsFullscreen();
  if (!loaded)
    return <div className="fixed inset-0 bg-black" aria-busy="true" />;
  const { a, b } = props.teamNames;
  const share = () =>
    void shareLink(matchUrls(publicOrigin(), matchId).hub, `${a} v ${b}`);

  return (
    <div className="fixed inset-0 overflow-hidden bg-black font-sans">
      <TvBoard {...props} />
      <div
        className={cn(
          'absolute top-4 right-4 flex gap-2 transition-opacity duration-300 focus-within:opacity-100',
          !isActive && 'pointer-events-none opacity-0'
        )}
      >
        {onScoreHere && (
          <Button
            variant="secondary"
            className="h-11 gap-2"
            onClick={onScoreHere}
          >
            <Smartphone />
            Score on this device
          </Button>
        )}
        <Button
          variant="secondary"
          size="icon-lg"
          className="size-11"
          aria-label="Share link"
          onClick={share}
        >
          <Share2 />
        </Button>
        {document.fullscreenEnabled && (
          <Button
            variant="secondary"
            size="icon-lg"
            className="size-11"
            aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
            onClick={() =>
              void (
                isFullscreen
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              ).catch(() => {})
            }
          >
            {isFullscreen ? <Minimize /> : <Maximize />}
          </Button>
        )}
      </div>
    </div>
  );
}

/** True for a few seconds after the pointer, a touch or a key moves. */
function useIsPointerActive() {
  const [isActive, setActive] = useState(true);
  useEffect(() => {
    let timer = setTimeout(() => setActive(false), IDLE_MS);
    const wake = () => {
      setActive(true);
      clearTimeout(timer);
      timer = setTimeout(() => setActive(false), IDLE_MS);
    };
    const kinds = ['pointermove', 'pointerdown', 'keydown'] as const;
    for (const kind of kinds) window.addEventListener(kind, wake);
    return () => {
      clearTimeout(timer);
      for (const kind of kinds) window.removeEventListener(kind, wake);
    };
  }, []);
  return isActive;
}

const subscribeFullscreen = (onChange: () => void) => {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
};

function useIsFullscreen() {
  return useSyncExternalStore(
    subscribeFullscreen,
    () => document.fullscreenElement !== null,
    () => false
  );
}
