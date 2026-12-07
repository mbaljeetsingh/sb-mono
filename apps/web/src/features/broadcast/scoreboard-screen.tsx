import { MatchNotFoundScreen } from '@/features/match/match-not-found-screen';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { useBroadcast } from './use-broadcast';

/** /m/{id}/scoreboard: the courtside tablet or venue TV, full viewport. */
export function ScoreboardScreen({
  matchId,
  themeOverride,
}: {
  matchId: string;
  themeOverride?: string;
}) {
  useWakeLock();
  const { entry, props, loaded, isMissing } = useBroadcast(
    matchId,
    'scoreboard',
    themeOverride
  );
  if (isMissing) return <MatchNotFoundScreen />;
  const Theme = entry.component;
  return (
    <div className="fixed inset-0 overflow-hidden bg-black pt-[max(env(safe-area-inset-top),8px)] pr-[max(env(safe-area-inset-left),env(safe-area-inset-right),8px)] pb-[max(env(safe-area-inset-bottom),8px)] pl-[max(env(safe-area-inset-left),env(safe-area-inset-right),8px)] font-sans">
      {loaded && <Theme {...props} />}
    </div>
  );
}
