import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@/components/ui/drawer';
import { cn } from '@/lib/utils';

// A sheet from the bottom edge, like the app's native page sheets: a grip
// bar, swipe down to close (a drag on the body scrolls it first, then moves
// the sheet), and a body that scrolls clear of the home indicator. The
// Floor sheets, the match sheet and the phone form of ResponsiveDialog.

export function BottomSheet({
  open,
  onOpenChange,
  dismissible,
  className,
  bodyClassName,
  hasCornerClose = false,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** False while work runs that closing would cut short: Escape, a press
   *  outside and a swipe then leave it open. */
  dismissible?: boolean;
  /** The sheet's own classes: width, height, corners. */
  className?: string;
  /** The scrolling body's: its padding. */
  bodyClassName?: string;
  /** A small Close over the header's top-right corner that stays put while
   *  the body scrolls, for a header drawn with `hasClose={false}`. Last in
   *  the sheet, so a keyboard or mouse open focuses a form's first field. */
  hasCornerClose?: boolean;
  children: ReactNode;
}) {
  return (
    <Drawer
      open={open}
      onOpenChange={(next: boolean) => onOpenChange(next)}
      dismissible={dismissible ?? true}
    >
      <DrawerContent
        // At the top level, not inside a sheet it's opened from: a nested
        // drawer inherits its parent's popup as its container, and WebKit
        // then lays it out inside the parent's scroll area, off screen.
        container={typeof document === 'undefined' ? undefined : document.body}
        className={cn(
          'mx-auto max-w-2xl rounded-t-3xl rounded-b-none border-b-0 data-[swipe-axis=y]:max-h-[92dvh]',
          className
        )}
      >
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border-strong"
          />
          <div
            className={cn(
              'relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]',
              bodyClassName
            )}
          >
            {children}
          </div>
          {/* Outside the scrolling body, so it never scrolls away. */}
          {hasCornerClose && (
            <CloseButton className="absolute top-6 right-4 size-8" />
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

const HEADER = {
  /** The Floor look: a large title and a close tile. */
  lg: { title: 'text-2xl', description: 'mt-1 text-[15px] text-pretty' },
  /** The form sheets (players, format): a smaller title. */
  sm: { title: 'text-lg', description: 'mt-1 text-xs text-pretty' },
} as const;

function CloseButton({ className }: { className?: string }) {
  return (
    <DrawerClose
      render={
        <Button
          variant="secondary"
          size="icon-lg"
          className={cn('shrink-0', className)}
          aria-label="Close"
        />
      }
    >
      <X />
    </DrawerClose>
  );
}

/** A bottom sheet's title, description and close button. */
export function BottomSheetHeader({
  title,
  description,
  aside,
  size = 'lg',
  hasClose = true,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Drawn left of the close button (the events sheet's theme toggle). */
  aside?: ReactNode;
  size?: keyof typeof HEADER;
  /** False when the BottomSheet has `hasCornerClose`. */
  hasClose?: boolean;
  className?: string;
}) {
  const look = HEADER[size];
  return (
    <div
      className={cn(
        'flex items-start gap-3 pt-3 pb-4',
        !hasClose && 'pr-10',
        className
      )}
    >
      <div className="min-w-0 flex-1">
        <DrawerTitle className={look.title}>{title}</DrawerTitle>
        {description && (
          <DrawerDescription className={look.description}>
            {description}
          </DrawerDescription>
        )}
      </div>
      {aside}
      {hasClose && <CloseButton className="size-11 rounded-xl" />}
    </div>
  );
}
