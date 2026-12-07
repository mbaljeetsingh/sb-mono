import { Pause, Play, Plus, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { clipsToVideo } from '@/lib/highlight-clips';
import { replayTimeAt } from '@/lib/render-sync';
import { buildSnapshotPlan } from '@/lib/snapshot-plan';
import type { ClipCard } from './clip-cards';
import { FitBanner } from './fit-banner';
import { FullRenderPanel } from './full-render-panel';
import { HighlightTimeline } from './highlight-timeline';
import { HighlightsPanel } from './highlights-panel';
import { OptionToggle } from './option-toggle';
import { RenderCard } from './render-card';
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

const SIZES = [
  { value: 's', label: 'S', ariaLabel: 'Small score' },
  { value: 'm', label: 'M', ariaLabel: 'Medium score' },
  { value: 'l', label: 'L', ariaLabel: 'Large score' },
] as const;

// Keyed by the file's fingerprint by its parent, so a different file starts
// clean: clips, thumbnails and exports never leak across recordings.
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
  const exporter = useRenderExport(
    recording.file,
    plan,
    snapshots.capture,
    playback.pause
  );
  const preview = (card: ClipCard) => {
    highlights.setActiveId(card.id);
    playback.seek(card.startMs);
  };

  const totalGames = match.firstPoints.length;
  const syncedCount = Object.keys(anchors).length;
  const isHighlights = mode === 'highlights';

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="min-w-0 space-y-4">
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
        <FitBanner
          time={recording.time}
          durationMs={playback.durationMs}
          window={match.window}
        />
        <RenderCard
          title="Timeline"
          aside={
            <div className="flex items-center gap-2">
              {isHighlights && (
                <Button
                  variant="secondary"
                  disabled={!playback.durationMs}
                  onClick={() => highlights.add(playback.playheadMs())}
                >
                  <Plus />
                  Add clip
                </Button>
              )}
              <Button
                variant="secondary"
                size="icon"
                className="rounded-full"
                aria-label={playback.isPlaying ? 'Pause' : 'Play'}
                disabled={!playback.durationMs}
                onClick={playback.toggle}
              >
                {playback.isPlaying ? <Pause /> : <Play />}
              </Button>
            </div>
          }
        >
          <HighlightTimeline
            playback={playback}
            anchors={anchors}
            highlights={isHighlights ? highlights : null}
            onPreview={preview}
          />
        </RenderCard>
      </div>

      <aside className="min-w-0 space-y-4 lg:sticky lg:top-[calc(4.5rem+env(safe-area-inset-top))]">
        <RenderCard>
          <div className="space-y-4">
            <OptionToggle
              label="Output"
              isFull
              value={mode}
              onChange={setMode}
              options={[
                { value: 'full', label: 'Full match' },
                { value: 'highlights', label: 'Highlight reel' },
              ]}
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium">Score size</span>
              <OptionToggle
                label="Score size"
                value={size}
                onChange={setSize}
                options={SIZES}
              />
            </div>
            <VideoPicker
              variant="secondary"
              className="h-10 w-full"
              onFiles={onFiles}
            >
              <Upload />
              Change video
            </VideoPicker>
          </div>
        </RenderCard>

        <SyncPoints
          firstPoints={match.firstPoints}
          anchors={anchors}
          setAnchor={setAnchor}
          playback={playback}
          syncedCount={syncedCount}
        />

        {!isHighlights && (
          <FullRenderPanel
            exporter={exporter}
            frameCount={plan.length}
            syncedCount={syncedCount}
            totalGames={totalGames}
          />
        )}
      </aside>

      {isHighlights && (
        <div className="lg:col-span-2">
          <HighlightsPanel
            url={recording.url}
            highlights={highlights}
            exporter={exporter}
            teamNames={match.themeProps.teamNames}
            onPreview={preview}
          />
        </div>
      )}
    </div>
  );
}
