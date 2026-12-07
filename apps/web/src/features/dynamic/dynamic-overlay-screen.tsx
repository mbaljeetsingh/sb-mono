import { useDynamicBinding } from '@sb/sync/react';
import { cn } from 'cn';
import { useEffect, useState } from 'react';
import { OverlayStage } from '@/features/broadcast/overlay-stage';
import { useTransparentPage } from '@/features/broadcast/use-transparent-page';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { useOnAir } from './use-on-air';

const SLOTS = ['a', 'b'] as const;
const WAITING_CARD_MS = 10_000;

/**
 * /d/{id}/overlay: pasted into OBS once, never edited. Follows whichever match
 * the operator binds, crossfading between them. Loads signed out.
 */
export function DynamicOverlayScreen({
  dynamicId,
  themeOverride,
}: {
  dynamicId: string;
  themeOverride?: string;
}) {
  useWakeLock();
  useTransparentPage();
  const binding = useDynamicBinding(dynamicId);
  const { slots, broadcasts } = useOnAir(binding.matchId, themeOverride);
  const isWaitingCardDue = useIsWithin(WAITING_CARD_MS);
  const isWaiting = binding.loaded && !slots[slots.front] && isWaitingCardDue;

  return (
    <OverlayStage>
      {SLOTS.map((slot) => {
        const { entry, props, loaded, isMissing } = broadcasts[slot];
        const Theme = entry.component;
        return (
          <div
            key={slot}
            className={cn(
              'absolute inset-0 transition-opacity duration-300',
              slot === slots.front ? 'opacity-100' : 'opacity-0'
            )}
          >
            {slots[slot] && loaded && !isMissing && <Theme {...props} />}
          </div>
        );
      })}
      {/* A transparent page and a mistyped URL look the same in OBS, so
          confirm the URL resolves while the operator is pasting it. No id:
          it's the stream's control handle. */}
      <div
        className={cn(
          'absolute bottom-9 left-9 rounded-lg bg-neutral-950/80 px-4 py-3 font-mono text-sm text-neutral-50 transition-opacity duration-500',
          isWaiting ? 'opacity-100' : 'opacity-0'
        )}
      >
        Waiting for a match
      </div>
    </OverlayStage>
  );
}

/** True for the first `ms` after mount. */
function useIsWithin(ms: number) {
  const [isWithin, setIsWithin] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsWithin(false), ms);
    return () => window.clearTimeout(timer);
  }, [ms]);
  return isWithin;
}
