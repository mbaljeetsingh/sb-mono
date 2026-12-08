import type { SideId } from '@sb/engine';
import {
  BriefcaseMedical,
  Flag,
  type LucideIcon,
  Pause,
  PencilLine,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';

import { SectionLabel } from '@/components/option-group';
import { Sheet } from '@/components/sheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Card = 'yellow' | 'red' | 'black';
const SIDES = ['A', 'B'] as const;
const CARDS = ['yellow', 'red', 'black'] as const;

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
// undoable. Red and black cards and the resets need a second tap. Mirrors
// apps/web's match-events-sheet.tsx.
export function MatchEventsSheet({
  isOpen,
  onClose,
  onClosed,
  names,
  isSingleGame,
  on,
}: {
  isOpen: boolean;
  onClose: () => void;
  onClosed?: () => void;
  names: { a: string; b: string };
  isSingleGame: boolean;
  on: MatchEventHandlers;
}) {
  const [armed, setArmed] = useState<string | null>(null);
  const name = (side: SideId) =>
    (side === 'A' ? names.a : names.b) || `Team ${side}`;
  const other = (side: SideId) => name(side === 'A' ? 'B' : 'A');
  const close = () => {
    setArmed(null);
    onClose();
  };
  const confirm = (id: string, action: () => void) => {
    if (armed !== id) return setArmed(id);
    setArmed(null);
    action();
  };
  // Close first: an action may open another sheet in its place.
  const run = (action: () => void) => {
    close();
    action();
  };
  const teamTone = (side: SideId) =>
    side === 'A' ? 'text-team-a-text' : 'text-team-b-text';

  return (
    <Sheet
      isOpen={isOpen}
      onClose={close}
      onClosed={onClosed}
      title="Timeouts, cards and more"
      description="Each one is saved as an event. Undo takes back an early end; a timeout or card stays until you correct it."
    >
      <Section title="Pause">
        {(['standard', 'medical'] as const).map((kind) => (
          <View key={kind} className="flex-row gap-2">
            {SIDES.map((side) => (
              <Tile
                key={side}
                icon={kind === 'standard' ? Pause : BriefcaseMedical}
                title={kind === 'standard' ? 'Timeout' : 'Medical'}
                detail={name(side)}
                className="flex-1"
                onPress={() => run(() => on.timeout(side, kind))}
              />
            ))}
          </View>
        ))}
      </Section>
      <Section title="Penalty cards">
        {CARDS.map((card) => (
          <View key={card} className="flex-row gap-2">
            {SIDES.map((side) => {
              const id = `${side}:${card}`;
              const act = () => run(() => on.penalty(side, card));
              const isArmed = armed === id;
              return (
                <Tile
                  key={side}
                  swatch={isArmed ? undefined : CARD_SWATCH[card]}
                  title={
                    isArmed
                      ? card === 'red'
                        ? `Tap again: point to ${other(side)}`
                        : `Tap again: ${name(side)} disqualified`
                      : `${card[0]!.toUpperCase()}${card.slice(1)} card`
                  }
                  detail={isArmed ? undefined : name(side)}
                  isArmed={isArmed}
                  className="flex-1"
                  onPress={() => (card === 'yellow' ? act() : confirm(id, act))}
                />
              );
            })}
          </View>
        ))}
      </Section>
      <Section title="End the match early">
        {SIDES.map((side) => (
          <Tile
            key={`w${side}`}
            icon={Flag}
            iconClassName={teamTone(side)}
            title={`Walkover to ${name(side)}`}
            detail={`${other(side)} didn't show`}
            onPress={() => run(() => on.walkover(side))}
          />
        ))}
        {SIDES.map((side) => (
          <Tile
            key={`r${side}`}
            icon={XCircle}
            iconClassName={teamTone(side)}
            title={`${name(side)} retired`}
            detail={`Match to ${other(side)}`}
            onPress={() => run(() => on.retirement(side))}
          />
        ))}
      </Section>
      <Section title="Score">
        <Tile
          icon={PencilLine}
          title="Correct the score"
          onPress={() => run(on.openCorrection)}
        />
        {!isSingleGame && (
          <Tile
            icon={RotateCcw}
            title={
              armed === 'game'
                ? 'Tap again: this game goes back to 0–0'
                : 'Reset this game to 0–0'
            }
            isArmed={armed === 'game'}
            onPress={() => confirm('game', () => run(on.resetGame))}
          />
        )}
        <Tile
          icon={Trash2}
          title={
            armed === 'match'
              ? 'Tap again: every point is cleared'
              : 'Reset the whole match to 0–0'
          }
          isArmed={armed === 'match'}
          onPress={() => confirm('match', () => run(on.resetMatch))}
        />
      </Section>
    </Sheet>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <SectionLabel>{title}</SectionLabel>
      <View className="gap-2">{children}</View>
    </View>
  );
}

/** A big secondary tile; destructive while it waits for its second tap. */
function Tile({
  icon,
  iconClassName,
  swatch,
  title,
  detail,
  isArmed = false,
  className,
  onPress,
}: {
  icon?: LucideIcon;
  iconClassName?: string;
  /** A card's colour, in place of an icon. */
  swatch?: string;
  title: string;
  detail?: string;
  isArmed?: boolean;
  className?: string;
  onPress: () => void;
}) {
  const tone = isArmed ? 'text-destructive-foreground' : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 rounded-2xl px-4 py-3 active:opacity-80',
        isArmed ? 'bg-destructive' : 'bg-secondary',
        className
      )}
    >
      {swatch ? (
        <View className={cn('h-5 w-3.5 rounded-[3px]', swatch)} />
      ) : icon ? (
        <Icon as={icon} size={20} className={cn(iconClassName, tone)} />
      ) : null}
      <View className="min-w-0 flex-1">
        <Text className={cn('text-[15px] font-semibold', tone)}>{title}</Text>
        {detail ? (
          <Text numberOfLines={1} className="text-sm text-muted-foreground">
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
