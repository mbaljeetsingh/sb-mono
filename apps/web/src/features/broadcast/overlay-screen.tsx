import { useWakeLock } from '@/hooks/use-wake-lock';
import { OverlayStage } from './overlay-stage';
import { useBroadcast } from './use-broadcast';
import { useTransparentPage } from './use-transparent-page';

/**
 * /m/{id}/overlay: the OBS browser source. Transparent, no chrome, and blank
 * until the score is known, so it never flashes 0–0 or the wrong theme on air.
 */
export function OverlayScreen({
  matchId,
  themeOverride,
}: {
  matchId: string;
  themeOverride?: string;
}) {
  // Overlay links also go full-screen on venue TVs; a no-op inside OBS.
  useWakeLock();
  useTransparentPage();
  const { entry, props, loaded, isMissing } = useBroadcast(
    matchId,
    'overlay',
    themeOverride
  );
  const Theme = entry.component;
  return (
    <OverlayStage>{loaded && !isMissing && <Theme {...props} />}</OverlayStage>
  );
}
