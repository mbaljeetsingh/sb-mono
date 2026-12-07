import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

/**
 * A bottom sheet in the Floor look, as the match sheet draws it: a large
 * title, a plain description, a close tile, and a scrolling body.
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
    <Sheet open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[92dvh] max-w-2xl gap-0 overflow-y-auto rounded-t-3xl px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="flex-row items-start gap-3 px-0 pt-5 pb-4">
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-2xl">{title}</SheetTitle>
            <SheetDescription className="mt-1 text-[15px]">
              {description}
            </SheetDescription>
          </div>
          {aside}
          <SheetClose
            render={
              <Button
                variant="secondary"
                size="icon-lg"
                className="size-11 shrink-0 rounded-xl"
                aria-label="Close"
              />
            }
          >
            <X />
          </SheetClose>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>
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
