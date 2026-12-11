import { XIcon } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { MatchHistory } from './match-history';

/** History over the setup court (`/?history=1`; it was /matches). */
export function MatchHistorySheet({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  return (
    <Sheet open={isOpen} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <SheetContent
        ref={scrollRef}
        side="right"
        // Its own close button below: the built-in one is pinned to the top
        // corner, under the status bar on a phone.
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto overscroll-y-contain px-4 pt-[env(safe-area-inset-top)] pb-[max(1rem,env(safe-area-inset-bottom))] data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
      >
        <SheetHeader className="flex-row items-start gap-3 px-0 pt-5 pb-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <SheetTitle className="text-2xl font-bold">History</SheetTitle>
            <SheetDescription>
              Open a match to watch it, score it or see its result.
            </SheetDescription>
          </div>
          <SheetClose
            render={
              <Button variant="ghost" size="icon-sm" className="bg-secondary" />
            }
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetClose>
        </SheetHeader>
        {isOpen && (
          <MatchHistory
            onStartNew={() => onOpenChange(false)}
            scrollRef={scrollRef}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
