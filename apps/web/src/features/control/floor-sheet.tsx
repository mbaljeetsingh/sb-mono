import type { ReactNode } from 'react';
import { BottomSheet, BottomSheetHeader } from '@/components/bottom-sheet';

/**
 * A bottom sheet in the Floor look, as the match sheet draws it: a large
 * title, a plain description, a close tile, and a scrolling body. Swipe
 * down to close.
 */
export function FloorSheet({
  open,
  onOpenChange,
  title,
  description,
  aside,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  /** Drawn left of the close tile (the events sheet's theme toggle). */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange}>
      <BottomSheetHeader
        title={title}
        description={description}
        aside={aside}
      />
      {children}
    </BottomSheet>
  );
}

/** A sentence-case group heading inside a Floor sheet. */
export function FloorSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}
