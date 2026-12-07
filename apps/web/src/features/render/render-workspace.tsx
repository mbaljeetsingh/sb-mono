import { Pause, Play, Plus, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { clipsToVideo } from '@/lib/highlight-clips';
import { replayTimeAt } from '@/lib/render-sync';
import { buildSnapshotPlan } from '@/lib/snapshot-plan';
import { FitBanner } from './fit-banner';
import { FullRenderPanel } from './full-render-panel';
import { HighlightTimeline } from './highlight-timeline';
import { HighlightsPanel } from './highlights-panel';
import { OptionToggle } from './option-toggle';
import type { OverlaySize } from './score-overlay';
import { SyncPoints } from './sync-points';
import { useAnchors } from './use-anchors';
import { useHighlights } from './use-highlights';
import { useOverlaySnapshots } from './use-overlay-snapshots';
import { usePlayback } from './use-playback';
import type { Recording } from './use-recording';
import { useRenderExport } from './use-render-export';
import type { ReplayMatch } from './use-replay-match';
import { VideoPicker } from './video-picker';
import { VideoStage } from './video-stage';

type RenderWorkspaceProps = {
  matchId: string;
  match: ReplayMatch;
  recording: Recording;
  onFiles: (files: File[]) => void;
};

/** One recording, synced to the log. Keyed by the file's fingerprint, so a
 *  different file starts clean: clips, thumbnails and exports never leak. */
export function RenderWorkspace({
  matchId,
  match,
  recording,
  onFiles,
}: RenderWorkspaceProps) {
  const playback = usePlayback();
  const { anchors, setAnchor } = useAnchors(matchId, recording.key);
  const [mode, setMode] = useState<'full' | 'highlights'>('full');
  const [size, setSize] = useState<OverlaySize>('m');
  const plan = useMemo(
    () => buildSnapshotPlan(match.events, anchors),
    [match.events, anchors]
  );
  const videoClips = useMemo(
    () => clipsToVideo(match.clips, anchors),
    [match.clips, anchors]
  );
  const highlights = useHighlights(videoClips, playback.durationMs);
  const snapshots = useOverlaySnapshots();
  const exporter = useRenderExport({
    file: recording.file,
    plan,
    capture: snapshots.capture,
    beforeExport: playback.pause,
  });

  const totalGames = match.firstPoints.length;
  const syncedCount = Object.keys(anchors).length;
  const isHighlights = mode === 'highlights';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <OptionToggle
            label="Output"
            size="default"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'full', label: 'Full match' },
              { value: 'highlights', label: 'Highlight reel' },
            ]}
          />
          <VideoPicker variant="ghost" size="sm" onFiles={onFiles}>
            <Upload />
            Change video
          </VideoPicker>
        </div>
        <div className="flex items-center gap-3">
          <OptionToggle
            label="Score size"
            value={size}
            onChange={setSize}
            options={(['s', 'm', 'l'] as const).map((s) => ({
              value: s,
              label: s.toUpperCase(),
            }))}
          />
          <span className="text-xs text-fg-muted">
            {syncedCount} of {totalGames} game{totalGames === 1 ? '' : 's'}{' '}
            synced
          </span>
        </div>
      </div>

      <FitBanner
        time={recording.time}
        durationMs={playback.durationMs}
        window={match.window}
      />

      <VideoStage
        url={recording.url}
        videoProps={playback.videoProps}
        match={match}
        atMs={replayTimeAt(anchors, playback.currentMs)}
        size={size}
      />
      {snapshots.host({
        match,
        width: playback.size.width,
        height: playback.size.height,
        size,
      })}

      <section className="rounded-lg border border-border bg-surface p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="icon-sm"
              aria-label={playback.isPlaying ? 'Pause' : 'Play'}
              disabled={!playback.durationMs}
              onClick={playback.toggle}
            >
              {playback.isPlaying ? <Pause /> : <Play />}
            </Button>
            <h2 className="text-[11px] font-bold tracking-wider text-fg-subtle uppercase">
              Timeline
            </h2>
          </div>
          {isHighlights && (
            <Button
              variant="secondary"
              size="sm"
              disabled={!playback.durationMs}
              onClick={() => highlights.add(playback.playheadMs())}
            >
              <Plus />
              Add clip at playhead
            </Button>
          )}
        </div>
        <HighlightTimeline
          durationMs={playback.durationMs}
          currentMs={playback.currentMs}
          anchors={anchors}
          cards={isHighlights ? highlights.cards : []}
          isSelected={highlights.isSelected}
          activeId={highlights.activeId}
          onSeek={playback.seek}
          onSelect={(card) => {
            highlights.setActiveId(card.id);
            playback.seek(card.startMs);
          }}
        />
      </section>

      <SyncPoints
        firstPoints={match.firstPoints}
        anchors={anchors}
        canSync={playback.durationMs > 0}
        onSync={(game, eventTs) =>
          setAnchor(game, { videoMs: playback.playheadMs(), eventTs })
        }
        onClear={(game) => setAnchor(game, null)}
      />

      {isHighlights ? (
        <HighlightsPanel
          url={recording.url}
          highlights={highlights}
          exporter={exporter}
          teamNames={match.themeProps.teamNames}
          onPreview={(card) => {
            highlights.setActiveId(card.id);
            playback.seek(card.startMs);
          }}
        />
      ) : (
        <FullRenderPanel
          exporter={exporter}
          frameCount={plan.length}
          syncedCount={syncedCount}
          totalGames={totalGames}
        />
      )}
    </div>
  );
}
