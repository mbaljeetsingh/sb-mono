import { prefKeys } from '@sb/app';
import { useMemo } from 'react';
import { ulid } from 'ulid';
import { toast } from '@/components/ui/toast';
import { useLocalStorage } from '@/hooks/use-local-storage';
import {
  formatClockMs,
  isHighlight,
  type VideoPoint,
} from '@/lib/played-points';
import {
  buildClips,
  isStoredClips,
  type ManualClip,
  manualClipAt,
  type StoredClips,
  withClip,
  withoutClip,
} from './clips';

const NONE: StoredClips = {};
const NO_CLIPS: readonly ManualClip[] = [];

type UseClipsOptions = {
  matchId: string;
  fileKey: string;
  points: readonly VideoPoint[];
  durationMs: number;
  gameCount: number;
};

/** What's worth keeping of a video: its highlights, and the clips added by
 *  hand. Those are saved on this device, like where the video lines up. */
export function useClips({
  matchId,
  fileKey,
  points,
  durationMs,
  gameCount,
}: UseClipsOptions) {
  const [stored, setStored] = useLocalStorage(
    prefKeys.videoClips(matchId),
    NONE,
    isStoredClips
  );
  const manual = stored[fileKey] ?? NO_CLIPS;
  const clips = useMemo(
    () => buildClips(points.filter(isHighlight), manual, gameCount),
    [points, manual, gameCount]
  );

  const add = (atMs: number) => {
    const clip = manualClipAt(ulid(), atMs, durationMs);
    setStored((current) => withClip(current, fileKey, clip));
    toast.success('Clip added to the highlights', {
      description: `${formatClockMs(clip.startMs)} to ${formatClockMs(clip.endMs)}`,
    });
  };

  const remove = (id: string) => {
    const removed = manual.find((m) => m.id === id);
    if (!removed) return;
    setStored((current) => withoutClip(current, fileKey, id));
    toast('Clip removed', {
      action: {
        label: 'Undo',
        onAction: () =>
          setStored((current) => withClip(current, fileKey, removed)),
      },
    });
  };

  return { clips, add, remove };
}
