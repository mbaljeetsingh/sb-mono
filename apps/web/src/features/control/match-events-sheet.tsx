import type { SideId } from '@sb/engine';
import { BriefcaseMedical, Flag, Pause, XCircle } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

type Card = 'yellow' | 'red' | 'black';
const SIDES = ['A', 'B'] as const;
const CARD_SWATCH: Record<Card, string> = {
  yellow: 'bg-yellow-400',
  red: 'bg-red-600',
  black: 'bg-foreground',
};

export type MatchEventHandlers = {
  timeout: (side: SideId, kind: 'standard' | 'medical') => void;
  penalty: (side: SideId, card: Card) => void;
  walkover: (winner: SideId) => void;
  retirement: (retiring: SideId) => void;
  openCorrection: () => void;
  resetGame: () => void;
  resetMatch: () => void;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-[11px] font-bold tracking-wider text-fg-subtle uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

// Timeouts, cards, early ends and resets: everything recorded as an event and
// undoable. Red and black cards and the resets need a second tap.
export function MatchEventsSheet({
  open,
  onOpenChange,
  names,
  isSingleGame,
  on,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  names: { a: string; b: string };
  isSingleGame: boolean;
  on: MatchEventHandlers;
}) {
  const [armed, setArmed] = useState<string | null>(null);
  const name = (side: SideId) =>
    (side === 'A' ? names.a : names.b) || `Team ${side}`;
  const other = (side: SideId) => name(side === 'A' ? 'B' : 'A');
  const confirm = (id: string, action: () => void) => {
    if (armed !== id) return setArmed(id);
    setArmed(null);
    action();
  };
  // Close first: an action may open another sheet in its place.
  const run = (action: () => void) => {
    onOpenChange(false);
    action();
  };
  const cardLabel = (side: SideId, card: Card) =>
    armed !== `${side}:${card}`
      ? `${card[0]!.toUpperCase()}${card.slice(1)} · ${name(side)}`
      : card === 'red'
        ? `Tap again — point to ${other(side)}`
        : `Tap again — DQ ${name(side)}`;

  return (
    <Sheet
      open={open}
      onOpenChange={(next: boolean) => {
        setArmed(null);
        onOpenChange(next);
      }}
    >
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[85vh] max-w-2xl rounded-t-2xl"
      >
        <SheetHeader className="flex-row items-center justify-between border-b border-border px-4 py-3 pr-14">
          <div>
            <SheetTitle className="text-lg font-semibold">
              Match events
            </SheetTitle>
            <SheetDescription className="text-[11px]">
              All recorded as events · undoable
            </SheetDescription>
          </div>
          <ThemeToggle />
        </SheetHeader>
        <div className="flex flex-col gap-5 overflow-y-auto px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))]">
          <Section title="Pause">
            <div className="grid grid-cols-2 gap-2">
              {(['standard', 'medical'] as const).flatMap((kind) =>
                SIDES.map((side) => (
                  <Button
                    key={kind + side}
                    variant="outline"
                    className="h-auto py-2 whitespace-normal"
                    onClick={() => run(() => on.timeout(side, kind))}
                  >
                    {kind === 'standard' ? <Pause /> : <BriefcaseMedical />}
                    {kind === 'standard' ? 'Timeout' : 'Medical'} · {name(side)}
                  </Button>
                ))
              )}
            </div>
          </Section>
          <Section title="Penalty cards">
            <div className="grid grid-cols-2 gap-2">
              {(['yellow', 'red', 'black'] as const).flatMap((card) =>
                SIDES.map((side) => {
                  const id = `${side}:${card}`;
                  const act = () => run(() => on.penalty(side, card));
                  return (
                    <Button
                      key={id}
                      variant={armed === id ? 'destructive' : 'outline'}
                      className="h-auto py-2 whitespace-normal"
                      onClick={() =>
                        card === 'yellow' ? act() : confirm(id, act)
                      }
                    >
                      {armed !== id && (
                        <span
                          className={cn(
                            'size-3 shrink-0 rounded-[2px]',
                            CARD_SWATCH[card]
                          )}
                        />
                      )}
                      {cardLabel(side, card)}
                    </Button>
                  );
                })
              )}
            </div>
          </Section>
          <Section title="End match">
            {SIDES.map((side) => (
              <EndRow
                key={`w${side}`}
                icon={
                  <Flag
                    className={side === 'A' ? 'text-team-a' : 'text-team-b'}
                  />
                }
                title={`Walkover · ${name(side)} wins`}
                detail={`${other(side)} didn't show`}
                onClick={() => run(() => on.walkover(side))}
              />
            ))}
            {SIDES.map((side) => (
              <EndRow
                key={`r${side}`}
                icon={
                  <XCircle
                    className={side === 'A' ? 'text-team-a' : 'text-team-b'}
                  />
                }
                title={`Retirement · ${name(side)}`}
                detail={`${name(side)} injured · ${other(side)} wins`}
                onClick={() => run(() => on.retirement(side))}
              />
            ))}
          </Section>
          <Button variant="outline" onClick={() => run(on.openCorrection)}>
            Score correction…
          </Button>
          <Section title="Danger">
            {!isSingleGame && (
              <Button
                variant={armed === 'game' ? 'destructive' : 'outline'}
                onClick={() => confirm('game', () => run(on.resetGame))}
              >
                {armed === 'game'
                  ? 'Tap again — current game back to 0–0'
                  : 'Reset current game to 0–0'}
              </Button>
            )}
            <Button
              variant={armed === 'match' ? 'destructive' : 'outline'}
              onClick={() => confirm('match', () => run(on.resetMatch))}
            >
              {armed === 'match'
                ? 'Tap again to confirm — clears all events'
                : 'Reset entire match to 0–0'}
            </Button>
          </Section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function EndRow({
  icon,
  title,
  detail,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <Button
      variant="outline"
      className="h-auto justify-start gap-3 p-3 text-left whitespace-normal"
      onClick={onClick}
    >
      {icon}
      <span className="flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-[11px] font-normal text-fg-subtle">
          {detail}
        </span>
      </span>
    </Button>
  );
}
