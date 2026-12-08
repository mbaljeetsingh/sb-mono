import {
  Sheet,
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
  return (
    <Sheet open={isOpen} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto px-4 pt-[env(safe-area-inset-top)] pb-[max(1rem,env(safe-area-inset-bottom))] data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
      >
        <SheetHeader className="px-0 pt-5 pb-4">
          <SheetTitle className="text-2xl font-bold">History</SheetTitle>
          <SheetDescription>
            Open a match to watch it, score it or see its result.
          </SheetDescription>
        </SheetHeader>
        {isOpen && <MatchHistory onStartNew={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}
