import type { SideId } from '@sb/engine';
import {
  BriefcaseMedical,
  Flag,
  Pause,
  PencilLine,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FloorSection as Section, FloorSheet } from './floor-sheet';

type Card = 'yellow' | 'red' | 'black';
const SIDES = ['A', 'B'] as const;
// The Floor sheet's big secondary tiles.
const TILE =
  'h-auto min-h-14 justify-start gap-3 rounded-2xl px-4 py-3 text-left text-[15px] whitespace-normal';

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
  // Red and black cards ask for a second tap, saying what it will do.
  const armedLabel = (side: SideId, card: Card) =>
    card === 'red'
      ? `Tap again: point to ${other(side)}`
      : `Tap again: ${name(side)} disqualified`;

  return (
    <FloorSheet
      open={open}
      onOpenChange={(next) => {
        setArmed(null);
        onOpenChange(next);
      }}
      title="Timeouts, cards and more"
      description="Each one is saved as an event, so Undo takes it back."
      aside={<ThemeToggle />}
    >
      <div className="flex flex-col gap-6">
        <Section title="Pause">
          <div className="grid grid-cols-2 gap-2">
            {(['standard', 'medical'] as const).flatMap((kind) =>
              SIDES.map((side) => (
                <Button
                  key={kind + side}
                  variant="secondary"
                  className={TILE}
                  onClick={() => run(() => on.timeout(side, kind))}
                >
                  {kind === 'standard' ? <Pause /> : <BriefcaseMedical />}
                  <TileLabel
                    title={kind === 'standard' ? 'Timeout' : 'Medical'}
                    detail={name(side)}
                  />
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
                    variant={armed === id ? 'destructive' : 'secondary'}
                    className={TILE}
                    onClick={() =>
                      card === 'yellow' ? act() : confirm(id, act)
                    }
                  >
                    {armed !== id && (
                      <span
                        className={cn(
                          'h-5 w-3.5 shrink-0 rounded-[3px]',
                          CARD_SWATCH[card]
                        )}
                      />
                    )}
                    {armed === id ? (
                      armedLabel(side, card)
                    ) : (
                      <TileLabel
                        title={`${card[0]!.toUpperCase()}${card.slice(1)} card`}
                        detail={name(side)}
                      />
                    )}
                  </Button>
                );
              })
            )}
          </div>
        </Section>
        <Section title="End the match early">
          {SIDES.map((side) => (
            <EndRow
              key={`w${side}`}
              icon={
                <Flag
                  className={side === 'A' ? 'text-team-a' : 'text-team-b'}
                />
              }
              title={`Walkover to ${name(side)}`}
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
              title={`${name(side)} retired`}
              detail={`Match to ${other(side)}`}
              onClick={() => run(() => on.retirement(side))}
            />
          ))}
        </Section>
        <Section title="Score">
          <Button
            variant="secondary"
            className={TILE}
            onClick={() => run(on.openCorrection)}
          >
            <PencilLine />
            Correct the score
          </Button>
          {!isSingleGame && (
            <Button
              variant={armed === 'game' ? 'destructive' : 'secondary'}
              className={TILE}
              onClick={() => confirm('game', () => run(on.resetGame))}
            >
              <RotateCcw />
              {armed === 'game'
                ? 'Tap again: this game goes back to 0–0'
                : 'Reset this game to 0–0'}
            </Button>
          )}
          <Button
            variant={armed === 'match' ? 'destructive' : 'secondary'}
            className={TILE}
            onClick={() => confirm('match', () => run(on.resetMatch))}
          >
            <Trash2 />
            {armed === 'match'
              ? 'Tap again: every point is cleared'
              : 'Reset the whole match to 0–0'}
          </Button>
        </Section>
      </div>
    </FloorSheet>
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
    <Button variant="secondary" className={TILE} onClick={onClick}>
      {icon}
      <TileLabel title={title} detail={detail} />
    </Button>
  );
}

function TileLabel({ title, detail }: { title: string; detail: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-semibold">{title}</span>
      <span className="block truncate text-sm font-normal text-muted-foreground">
        {detail}
      </span>
    </span>
  );
}
