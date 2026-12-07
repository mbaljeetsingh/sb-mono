import type { MatchEvent } from '@sb/sync';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatClockMs } from '@/lib/highlight-clips';
import { type AnchorMap, unsyncedGames } from '@/lib/render-sync';
import type { Anchor } from '@/lib/snapshot-plan';
import { RenderCard } from './render-card';
import type { Playback } from './use-playback';

type SyncPointsProps = {
  firstPoints: readonly (MatchEvent | null)[];
  anchors: AnchorMap;
  setAnchor: (game: number, anchor: Anchor | null) => void;
  playback: Playback;
  syncedCount: number;
};

// One anchor per game, so recordings stitched from per-game files (breaks
// trimmed) still line up game by game.
export function SyncPoints({
  firstPoints,
  anchors,
  setAnchor,
  playback,
  syncedCount,
}: SyncPointsProps) {
  const unsynced = unsyncedGames(firstPoints, anchors);
  const total = firstPoints.length;
  return (
    <RenderCard
      title="Sync points"
      aside={
        <span className="text-sm text-fg-muted tabular-nums">
          {syncedCount} of {total} synced
        </span>
      }
    >
      <p className="mb-3 text-sm leading-relaxed text-fg-muted">
        Scrub to the moment the first rally of each game is won, then tap Sync
        here. Do it for every game, even in one continuous recording, so each
        game’s score lines up with its footage.
      </p>
      {total === 0 && (
        <p className="text-sm text-fg-muted">This match has no points yet.</p>
      )}
      <ul className="flex flex-col gap-2">
        {firstPoints.map((point, game) => {
          const anchor = anchors[game];
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: the game number is the identity
              key={game}
              className="flex h-14 items-center gap-3 rounded-2xl bg-secondary/60 pr-2 pl-3"
            >
              <span className="w-14 shrink-0 text-sm font-semibold">
                Game {game + 1}
              </span>
              <span className="flex-1 text-sm text-fg-muted tabular-nums">
                {anchor ? formatClockMs(anchor.videoMs) : 'Not synced'}
              </span>
              {anchor && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Clear game ${game + 1} sync`}
                  onClick={() => setAnchor(game, null)}
                >
                  <X />
                </Button>
              )}
              <Button
                variant={anchor ? 'outline' : 'default'}
                className="font-semibold"
                disabled={!point || playback.durationMs === 0}
                onClick={() =>
                  point &&
                  setAnchor(game, {
                    videoMs: playback.playheadMs(),
                    eventTs: point.ts,
                  })
                }
              >
                {anchor ? 'Re-sync' : 'Sync here'}
              </Button>
            </li>
          );
        })}
      </ul>
      {syncedCount > 0 && unsynced.length > 0 && (
        <p className="mt-3 rounded-2xl bg-warning-soft px-3.5 py-2.5 text-sm text-warning">
          {unsynced.map((n) => `Game ${n}`).join(', ')} not synced. The score
          freezes on the last synced game for that part of the video.
        </p>
      )}
    </RenderCard>
  );
}
