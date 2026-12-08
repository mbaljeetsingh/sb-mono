import { matchDescription, standingLine } from '@sb/engine';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { TeamsHeading } from '@/features/control/scoring-chrome';
import { sportIdFromPreset, sportLabel } from '@/lib/sports';
import type { CourtColorPick } from './court-color-row';
import { MatchPanel } from './match-panel';

/** The match sheet over the court on phones and tablets. */
export function MatchSheet({
  matchId,
  open,
  onOpenChange,
  onCorrect,
  onEvents,
  onChangeEnds,
  onWatch,
  courtColor,
}: {
  matchId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCorrect?: () => void;
  onEvents?: () => void;
  onChangeEnds?: () => void;
  onWatch?: () => void;
  courtColor?: CourtColorPick;
}) {
  const { names, meta, format } = useMatchRow(matchId);
  const { state, config } = useMatchState(matchId);
  return (
    <Sheet open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[92dvh] max-w-2xl gap-0 overflow-y-auto rounded-t-3xl px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="flex-row items-start gap-3 px-0 pt-5 pb-4">
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-2xl">
              <TeamsHeading
                as="span"
                a={names.teamNames.a}
                b={names.teamNames.b}
                className="block whitespace-normal"
              />
            </SheetTitle>
            <SheetDescription className="mt-1 text-[15px]">
              {matchDescription(
                sportLabel(sportIdFromPreset(format.preset)),
                meta.isDoubles,
                config
              )}{' '}
              {standingLine(state, config)}
            </SheetDescription>
          </div>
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
        {open && (
          <MatchPanel
            matchId={matchId}
            onCorrect={onCorrect}
            onEvents={onEvents}
            onChangeEnds={onChangeEnds}
            onWatch={onWatch}
            courtColor={courtColor}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
