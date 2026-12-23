import { useMemo, useRef, useState } from 'react';
import { toast } from '@/components/ui/toast';
import {
  formatClockMs,
  isHighlight,
  type VideoPoint,
} from '@/lib/played-points';
import { buildClips, type ManualClip, manualClipAt } from './clips';

/** What's worth keeping of a video: its highlights, and the clips added by
 *  hand. */
export function useClips(
  points: readonly VideoPoint[],
  durationMs: number,
  gameCount: number
) {
  const [manual, setManual] = useState<ManualClip[]>([]);
  const seq = useRef(0);
  const clips = useMemo(
    () => buildClips(points.filter(isHighlight), manual, gameCount),
    [points, manual, gameCount]
  );

  const add = (atMs: number) => {
    seq.current += 1;
    const clip = manualClipAt(`manual-${seq.current}`, atMs, durationMs);
    setManual((current) => [...current, clip]);
    toast.success('Clip added to the highlights', {
      description: `${formatClockMs(clip.startMs)} to ${formatClockMs(clip.endMs)}`,
    });
  };

  const remove = (id: string) => {
    const removed = manual.find((m) => m.id === id);
    if (!removed) return;
    setManual((current) => current.filter((m) => m.id !== id));
    toast('Clip removed', {
      action: {
        label: 'Undo',
        onAction: () =>
          setManual((current) =>
            current.some((m) => m.id === id) ? current : [...current, removed]
          ),
      },
    });
  };

  return { clips, add, remove };
}
