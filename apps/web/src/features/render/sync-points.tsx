import type { MatchEvent } from '@sb/sync';
import { Button } from '@/components/ui/button';
import { formatClockMs } from '@/lib/highlight-clips';
import { type AnchorMap, unsyncedGames } from '@/lib/render-sync';
import type { Anchor } from '@/lib/snapshot-plan';
import type { Playback } from './use-playback';

type SyncPointsProps = {
  firstPoints: readonly (MatchEvent | null)[];
  anchors: AnchorMap;
  setAnchor: (game: number, anchor: Anchor | null) => void;
  playback: Playback;
};

// One anchor per game, so recordings stitched from per-game files (breaks
// trimmed) still line up game by game.
export function SyncPoints({
  firstPoints,
  anchors,
  setAnchor,
  playback,
}: SyncPointsProps) {
  const unsynced = unsyncedGames(firstPoints, anchors);
  return (
    <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <h2 className="text-[11px] font-bold tracking-wider text-fg-subtle uppercase">
        Sync points
      </h2>
      <p className="text-xs text-fg-muted">
        Scrub to the moment the first rally of each game ends (the point is
        won), then tap “Sync here”. Do this for every game — even in one
        continuous recording — so each game’s overlay lines up with its footage.
      </p>
      {firstPoints.length === 0 && (
        <p className="text-xs text-fg-muted">This match has no points yet.</p>
      )}
      <ul className="flex flex-col gap-2">
        {firstPoints.map((point, game) => {
          const anchor = anchors[game];
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: the game number is the identity
              key={game}
              className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2"
            >
              <span className="w-8 text-[11px] font-semibold text-fg-subtle">
                G{game + 1}
              </span>
              <Button
                size="sm"
                variant={anchor ? 'outline' : 'default'}
                disabled={!point || playback.durationMs === 0}
                onClick={() =>
                  point &&
                  setAnchor(game, {
                    videoMs: playback.playheadMs(),
                    eventTs: point.ts,
                  })
                }
              >
                {anchor ? 'Re-sync here' : 'Sync here'}
              </Button>
              <span className="flex-1 font-mono text-xs text-fg-subtle">
                {anchor
                  ? `video ${formatClockMs(anchor.videoMs)}`
                  : 'not synced'}
              </span>
              {anchor && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setAnchor(game, null)}
                >
                  Clear
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {Object.keys(anchors).length > 0 && unsynced.length > 0 && (
        <p className="rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-xs text-warning">
          {unsynced.map((n) => `Game ${n}`).join(', ')} not synced — the overlay
          will freeze on the last synced game’s score for that part of the
          video.
        </p>
      )}
    </section>
  );
}
