import { prefKeys } from '@sb/app';
import { useMemo, useState } from 'react';
import { ulid } from 'ulid';
import { toast } from '@/components/ui/toast';
import { readStorage, writeStorage } from '@/hooks/use-local-storage';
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
 *  hand. Those are saved on this device too, and read when the video opens. */
export function useClips({
  matchId,
  fileKey,
  points,
  durationMs,
  gameCount,
}: UseClipsOptions) {
  const key = prefKeys.videoClips(matchId);
  const read = () => readStorage(key, NONE, isStoredClips);
  const [stored, setStored] = useState(read);
  const change = (update: (clips: StoredClips) => StoredClips) => {
    setStored(update);
    // Over what is stored by now, which another tab may have changed.
    writeStorage(key, update(read()));
  };
  const manual = stored[fileKey] ?? NO_CLIPS;
  const clips = useMemo(
    () => buildClips(points.filter(isHighlight), manual, gameCount),
    [points, manual, gameCount]
  );

  const add = (atMs: number) => {
    const clip = manualClipAt(ulid(), atMs, durationMs);
    change((current) => withClip(current, fileKey, clip));
    toast.success('Clip added to the highlights', {
      description: `${formatClockMs(clip.startMs)} to ${formatClockMs(clip.endMs)}`,
    });
  };

  const remove = (id: string) => {
    const removed = manual.find((m) => m.id === id);
    if (!removed) return;
    change((current) => withoutClip(current, fileKey, id));
    toast('Clip removed', {
      action: {
        label: 'Undo',
        onAction: () =>
          change((current) => withClip(current, fileKey, removed)),
      },
    });
  };

  return { clips, add, remove };
}
