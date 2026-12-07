import {
  type PointerEvent,
  type SyntheticEvent,
  useRef,
  useState,
} from 'react';
import { Button } from '@/components/ui/button';
import { useLongPress } from '@/hooks/use-long-press';
import { useVibrate } from '@/hooks/use-vibrate';
import { POINTER_SLOP_PX } from '@/lib/recent-players';
import { cn } from '@/lib/utils';

type PlayerChipsProps = {
  names: string[];
  /** Names the row fills, for screen readers. */
  label: string;
  caption: string;
  isHintVisible: boolean;
  onPick: (name: string) => void;
  onRemove: (name: string) => void;
};

/**
 * One horizontally scrolling line of recent names. Touch pans natively; a
 * mouse drags it. The click that ends a drag or a long-press is swallowed,
 * or it would fill the field with whichever chip ends up under the pointer.
 */
export function PlayerChips({
  names,
  label,
  caption,
  isHintVisible,
  onPick,
  onRemove,
}: PlayerChipsProps) {
  const row = useRef<HTMLDivElement>(null);
  const shouldSwallowClick = useRef(false);
  const [isPannable, setPannable] = useState(false);

  const overflows = () =>
    !!row.current && row.current.scrollWidth > row.current.clientWidth;

  // Mouse only: hijacking touch would replace native momentum with a worse
  // copy. A row that fits never pans, so a click with a little drift still
  // counts.
  const startPan = (event: PointerEvent) => {
    shouldSwallowClick.current = false;
    const el = row.current;
    if (event.pointerType !== 'mouse' || !el || !overflows()) return;
    const startX = event.clientX;
    const startScroll = el.scrollLeft;
    const onMove = (move: globalThis.PointerEvent) => {
      const dx = move.clientX - startX;
      if (Math.abs(dx) > POINTER_SLOP_PX) shouldSwallowClick.current = true;
      el.scrollLeft = startScroll - dx;
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const swallowClick = (event: SyntheticEvent) => {
    if (!shouldSwallowClick.current) return;
    shouldSwallowClick.current = false;
    event.stopPropagation();
    event.preventDefault();
  };

  const removeByLongPress = (name: string) => {
    shouldSwallowClick.current = true;
    onRemove(name);
  };

  if (!names.length) return null;
  return (
    <fieldset aria-label={label} className="m-0 min-w-0 border-0 p-0">
      <div
        ref={row}
        className={cn(
          'flex gap-2 overflow-x-auto select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          isPannable && 'md:cursor-grab md:active:cursor-grabbing'
        )}
        onPointerEnter={() => setPannable(overflows())}
        onPointerDownCapture={startPan}
        onClickCapture={swallowClick}
      >
        {names.map((name) => (
          <PlayerChip
            key={name}
            name={name}
            onPick={onPick}
            onRemove={onRemove}
            onLongPress={removeByLongPress}
          />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-fg-subtle">
        {caption}
        {isHintVisible && ' · long-press a name to remove it'}
      </p>
    </fieldset>
  );
}

function PlayerChip({
  name,
  onPick,
  onRemove,
  onLongPress,
}: {
  name: string;
  onPick: (name: string) => void;
  onRemove: (name: string) => void;
  onLongPress: (name: string) => void;
}) {
  const { vibrate } = useVibrate();
  const longPress = useLongPress(() => {
    vibrate(15);
    onLongPress(name);
  });
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="shrink-0 rounded-full font-normal select-none"
      title={`Tap to use · long-press (or Delete) to remove ${name}`}
      {...longPress.handlers}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (!longPress.consumeLongPress()) onPick(name);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Delete' && event.key !== 'Backspace') return;
        event.preventDefault();
        onRemove(name);
      }}
    >
      {name}
    </Button>
  );
}
