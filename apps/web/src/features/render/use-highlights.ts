import { useMemo, useRef, useState } from 'react';
import { toast } from '@/components/ui/toast';
import type { VideoHighlightClip } from '@/lib/highlight-clips';
import {
  buildClipCards,
  type ManualClip,
  manualClipAt,
  type SideFilter,
} from './clip-cards';

// Selection stores exclusions only, so a recomputed list (new anchor, added
// clip) keeps what was already chosen.
export function useHighlights(
  clips: readonly VideoHighlightClip[],
  durationMs: number
) {
  const [manual, setManual] = useState<ManualClip[]>([]);
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const [side, setSide] = useState<SideFilter>('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const seq = useRef(0);

  const cards = useMemo(
    () => buildClipCards(clips, manual, side),
    [clips, manual, side]
  );
  const selected = cards.filter((c) => !excluded.has(c.id));
  const allSelected = cards.length > 0 && selected.length === cards.length;

  const toggle = (id: string) =>
    setExcluded((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const toggleAll = () =>
    setExcluded(allSelected ? new Set(cards.map((c) => c.id)) : new Set());

  const add = (atMs: number) => {
    seq.current += 1;
    const id = `manual-${seq.current}`;
    setManual((current) => [...current, manualClipAt(id, atMs, durationMs)]);
  };

  const remove = (id: string) => {
    const removed = manual.find((m) => m.id === id);
    if (!removed) return;
    setManual((current) => current.filter((m) => m.id !== id));
    if (activeId === id) setActiveId(null);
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

  return {
    cards,
    selected,
    allSelected,
    isSelected: (id: string) => !excluded.has(id),
    hasClips: clips.length > 0 || manual.length > 0,
    side,
    setSide,
    activeId,
    setActiveId,
    toggle,
    toggleAll,
    add,
    remove,
  };
}

export type Highlights = ReturnType<typeof useHighlights>;
