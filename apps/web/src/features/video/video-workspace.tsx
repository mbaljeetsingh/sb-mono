import type { MatchView } from '@sb/app';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { toast } from '@/components/ui/toast';
import { useTracking } from '@/features/tracking/use-tracking';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { isHighlight, pointsInVideo } from '@/lib/played-points';
import { buildSnapshotPlan, entryAt, planForWindow } from '@/lib/snapshot-plan';
import { assessRecordingFit } from '@/lib/video-metadata';
import type { Shown } from './as-shown';
import type { Clip } from './clips';
import { ClipsList } from './clips-list';
import { DropToChange } from './drop-to-change';
import { LineUpCard } from './line-up-card';
import type { PlayerLayer } from './player-controls';
import { PointsList } from './points-list';
import { PointsPanel } from './points-panel';
import { SaveMenu } from './save-menu';
import { useAnchors } from './use-anchors';
import { useClips } from './use-clips';
import { useLineUp } from './use-line-up';
import { useOverlaySnapshots } from './use-overlay-snapshots';
import { usePlayback } from './use-playback';
import { usePlayerSettings } from './use-player-settings';
import type { Recording } from './use-recording';
import { useVideoExport } from './use-video-export';
import { useVideoMatch } from './use-video-match';
import { VideoHeader } from './video-header';
import { VideoMenu } from './video-menu';
import { VideoPlayer } from './video-player';

/** A seek can land a hair before the moment asked for. */
const SEEK_SLACK_MS = 100;

type VideoWorkspaceProps = {
  matchId: string;
  view: MatchView;
  recording: Recording;
  played: { startMs: number; endMs: number };
  onFiles: (files: File[]) => void;
  onRemove: () => void;
};

// Keyed by the file by its parent, so nothing of one video is left in another.
export function VideoWorkspace({
  matchId,
  view,
  recording,
  played,
  onFiles,
  onRemove,
}: VideoWorkspaceProps) {
  const { team } = view.who;
  const match = useVideoMatch(view);
  const [settings, change] = usePlayerSettings();
  const { scoreSize } = settings;
  const playback = usePlayback({
    url: recording.url,
    isMuted: !settings.sound,
    onMutedChange: (isMuted) => change({ sound: !isMuted }),
  });
  const { currentMs, durationMs, seek, play } = playback;
  const { anchors, setAnchor } = useAnchors(matchId, recording.key);
  const section = useRef<HTMLElement>(null);
  const player = useRef<HTMLDivElement>(null);

  // What to do next shows under the player, once the video is open: off a
  // phone's screen from where it was picked.
  const isOpen = durationMs > 0;
  useEffect(() => {
    section.current?.scrollIntoView();
  }, [isOpen]);

  const fitOf = (lengthMs: number) =>
    assessRecordingFit(recording.time, lengthMs, played.startMs, played.endMs);
  const lineUp = useLineUp({
    games: match.games,
    anchors,
    setAnchor,
    playback,
    fitOf,
  });
  const points = useMemo(
    () => pointsInVideo(match.points, anchors, durationMs),
    [match.points, anchors, durationMs]
  );
  const current =
    points.findLast((p) => p.videoStartMs <= currentMs + SEEK_SLACK_MS) ?? null;
  const plan = useMemo(
    () =>
      planForWindow(
        buildSnapshotPlan(match.events, anchors),
        0,
        durationMs / 1000
      ),
    [match.events, anchors, durationMs]
  );
  const highlights = useMemo(() => points.filter(isHighlight), [points]);
  const { clips, add, remove } = useClips(
    highlights,
    durationMs,
    match.games.length
  );
  const snapshots = useOverlaySnapshots();
  const exporter = useVideoExport({
    file: recording.file,
    plan,
    match,
    scoreSize,
    capture: snapshots.capture,
    beforeExport: playback.pause,
  });
  const isSaving = exporter.job !== null;
  useWakeLock(isSaving);

  const isLinedUp = isOpen && !lineUp.step;
  // Until a game is lined up there's no telling the score.
  const hasScore = !lineUp.step && plan.length > 0;
  const setTracking = useCallback(
    (tracking: boolean) => change({ tracking }),
    [change]
  );
  const tracking = useTracking({
    isWanted: settings.tracking,
    onChange: setTracking,
    file: recording.file,
    fileKey: recording.key,
    points,
    durationMs,
    currentMs,
    isPaused: isSaving || !hasScore,
  });
  const shown: Shown = {
    withScore: hasScore && settings.score,
    flights: hasScore ? tracking.flights : null,
    withSound: settings.sound,
  };
  const layers: PlayerLayer[] = [];
  if (hasScore) {
    layers.push({
      label: 'Score',
      isOn: settings.score,
      onChange: (score) => change({ score }),
    });
    if (tracking.layer) layers.push(tracking.layer);
  }

  const watchFrom = useCallback(
    (ms: number) => {
      seek(ms);
      play();
      player.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
    [seek, play]
  );

  const saveClip = (clip: Clip) => {
    if (tracking.isMissingIn(clip)) {
      toast.info('Tracking isn’t done here yet', {
        description:
          'Play this clip and it goes first, or switch Tracking off to save it now.',
      });
    } else void exporter.saveClips([clip], shown);
  };

  return (
    <section
      ref={section}
      aria-label="Video"
      className="relative flex scroll-mt-safe-or-4 flex-col gap-3 lg:w-[min(72rem,calc(100vw-4rem))] lg:self-center"
    >
      <VideoHeader fileName={recording.file.name} exporter={exporter}>
        {isLinedUp && (
          <SaveMenu
            exporter={exporter}
            clips={clips}
            shown={shown}
            tracking={tracking.layer}
          />
        )}
        <VideoMenu
          hasScore={hasScore}
          scoreSize={scoreSize}
          onScoreSize={(size) => change({ scoreSize: size })}
          onFiles={onFiles}
          onRemove={onRemove}
        />
      </VideoHeader>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-stretch">
        <VideoPlayer
          ref={player}
          playback={playback}
          soundUrl={recording.soundUrl}
          match={match}
          points={points}
          current={current}
          scoreAtMs={
            shown.withScore
              ? (entryAt(plan, currentMs / 1000)?.replayTimeMs ?? null)
              : null
          }
          scoreSize={scoreSize}
          flights={shown.flights}
          isLiningUp={lineUp.step !== null}
          layers={layers}
          onReady={lineUp.begin}
          onClip={() => add(playback.playheadMs())}
        />
        {lineUp.step && (
          <LineUpCard
            key={`${lineUp.step.game.index}-${lineUp.step.pointIndex}`}
            step={lineUp.step}
            lineUp={lineUp}
            gameCount={match.games.length}
            fit={fitOf(durationMs)}
            playedAtMs={played.startMs}
            isRedo={Boolean(anchors[lineUp.step.game.index])}
            isByOtherGame={Object.values(anchors).some(Boolean)}
            team={team}
            onFiles={onFiles}
          />
        )}
        {isLinedUp && (
          <PointsPanel
            points={
              <PointsList
                games={match.games}
                anchors={anchors}
                points={points}
                currentId={current?.id ?? null}
                team={team}
                onWatch={watchFrom}
                isLocked={isSaving}
                onLineUp={lineUp.lineUp}
              />
            }
            highlights={
              <ClipsList
                clips={clips}
                savingId={exporter.job?.clipId ?? null}
                isLocked={isSaving}
                canSave={exporter.isSupported}
                onWatch={watchFrom}
                onSave={saveClip}
                onRemove={remove}
              />
            }
            highlightCount={clips.length}
          />
        )}
      </div>
      {snapshots.host({ match, ...playback.size, size: scoreSize })}
      <DropToChange isSaving={isSaving} onFiles={onFiles} />
    </section>
  );
}
