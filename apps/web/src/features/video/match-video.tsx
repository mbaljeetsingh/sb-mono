import type { MatchView } from '@sb/app';
import type { RallyShotsPatch } from '@sb/sync';
import { useEffect, useMemo, useState } from 'react';
import { clearNativeExports } from '@/app/native-shell';
import { toast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/errors';
import { isNative } from '@/lib/native';
import { clearScratchFiles } from '@/lib/scratch-file';
import { matchWindow } from '@/lib/video-sync';
import { AddVideo } from './add-video';
import { useRecording } from './use-recording';
import type { VideoWorkspace } from './video-workspace';

/** The player and all it needs. */
const loadWorkspace = async () => {
  try {
    return (await import('./video-workspace')).VideoWorkspace;
  } catch (error: unknown) {
    // A page open since before a deploy asks for files that went with it.
    console.warn('[video] load', error);
    toast.error("Couldn't load the video player", {
      description: 'Reload the page, then pick the video again.',
      duration: Infinity,
      action: { label: 'Reload', onAction: () => window.location.reload() },
    });
    return null;
  }
};

/**
 * The video of a finished match: picked on this device, never uploaded, and
 * gone from the page when it's closed. The player loads with the first video.
 */
export function MatchVideo({
  matchId,
  view,
  onCounted,
}: {
  matchId: string;
  view: MatchView;
  /** How many shots its rallies had, once they're counted. */
  onCounted: (shots: RallyShotsPatch) => void;
}) {
  const { events } = view.match;
  const played = useMemo(() => matchWindow(events), [events]);
  const { recording, pick, remove } = useRecording(matchId, played);
  const [isOpening, setOpening] = useState(false);
  const [Workspace, setWorkspace] = useState<typeof VideoWorkspace | null>(
    null
  );

  // Saving a match can leave gigabytes behind.
  useEffect(() => {
    void clearScratchFiles();
    if (isNative) void clearNativeExports();
  }, []);

  const onFiles = async (picked: File[]) => {
    // A drop can bring anything. No type is one this browser doesn't know.
    const files = picked.filter(
      ({ type }) => type === '' || type.startsWith('video/')
    );
    if (files.length === 0) {
      if (picked.length > 0) toast.error('That’s not a video');
      return;
    }
    setOpening(true);
    try {
      const loaded = await loadWorkspace();
      if (!loaded) return;
      setWorkspace(() => loaded);
      await pick(files);
    } catch (error: unknown) {
      console.warn('[video] open', error);
      toast.error("Couldn't open the video", {
        description: errorMessage(error),
      });
    } finally {
      setOpening(false);
    }
  };

  if (Workspace && recording && played) {
    return (
      <Workspace
        key={recording.key}
        matchId={matchId}
        view={view}
        recording={recording}
        played={played}
        onFiles={(files) => void onFiles(files)}
        onRemove={remove}
        onCounted={onCounted}
      />
    );
  }
  return (
    <AddVideo
      isOpening={isOpening}
      // The player has been here: its video was removed.
      autoFocus={Workspace !== null}
      onFiles={(files) => void onFiles(files)}
    />
  );
}
