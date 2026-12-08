import {
  breakLabel,
  type GameEndBoundary,
  intervalSecondsLeft,
} from '@sb/engine';
import type { MatchEvent } from '@sb/sync';
import { ArrowLeftRight, Play, Trophy, Undo2 } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';

// The guard after a game- or match-ending rally: court taps are paused and
// this bar says what happened, so a stray tap can't score the next game while
// the scorer checks. Not a dialog: the score stays in view.

export function GameEndBar({
  boundary,
  events,
  breakSeconds,
  isCompact = false,
  onUndo,
  onNext,
  onChangeEnds,
}: {
  boundary: GameEndBoundary;
  events: readonly MatchEvent[];
  breakSeconds: number;
  /** A phone on its side: drop the detail line so the score stays in view. */
  isCompact?: boolean;
  onUndo: () => void;
  /** Start the next game, or open the result. */
  onNext: () => void;
  /** Between games, where ends change. */
  onChangeEnds?: () => void;
}) {
  const { winner } = boundary;
  return (
    <View
      accessibilityLiveRegion="polite"
      className="gap-2.5 rounded-2xl border border-border bg-card p-3.5"
    >
      <View className="flex-row items-center justify-between gap-2">
        <Text className="shrink text-lg font-bold" accessibilityRole="header">
          {boundary.lead}{' '}
          {winner && (
            <Text
              className={cn(
                'text-lg font-bold',
                winner.side === 'A' ? 'text-team-a-text' : 'text-team-b-text'
              )}
            >
              {winner.name}
            </Text>
          )}
        </Text>
        {onChangeEnds && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change ends"
            onPress={onChangeEnds}
            className="size-10 items-center justify-center rounded-xl active:bg-accent"
          >
            <Icon as={ArrowLeftRight} size={20} />
          </Pressable>
        )}
      </View>
      {!isCompact && (
        <Text className="text-[13px] leading-snug text-muted-foreground">
          {boundary.detail}
        </Text>
      )}
      <View className="flex-row gap-2">
        <BarButton
          isInverse={false}
          icon={Undo2}
          label={boundary.undoLabel}
          detail={boundary.backTo}
          onPress={onUndo}
        />
        <BarButton
          isInverse
          icon={boundary.isMatchOver ? Trophy : Play}
          label={boundary.nextLabel}
          detail={
            boundary.isMatchOver ? (
              'Result and rematch'
            ) : (
              <BreakClock events={events} seconds={breakSeconds} />
            )
          }
          onPress={onNext}
        />
      </View>
    </View>
  );
}

function BarButton({
  isInverse,
  icon,
  label,
  detail,
  onPress,
}: {
  isInverse: boolean;
  icon: LucideIcon;
  label: string;
  detail: ReactNode;
  onPress: () => void;
}) {
  const tone = isInverse ? 'text-background' : 'text-secondary-foreground';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={cn(
        'h-13 min-w-0 flex-1 flex-row items-center justify-center gap-2 rounded-2xl px-2.5 active:opacity-85',
        isInverse ? 'bg-foreground' : 'bg-secondary'
      )}
    >
      <Icon as={icon} size={20} className={tone} />
      <View className="min-w-0 shrink">
        <Text
          numberOfLines={1}
          className={cn('text-[15px] leading-tight font-semibold', tone)}
        >
          {label}
        </Text>
        <Text
          numberOfLines={1}
          className={cn('text-[11px] font-medium opacity-75', tone)}
        >
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

/** Ticks once a second, so only this line re-renders. */
function BreakClock({
  events,
  seconds,
}: {
  events: readonly MatchEvent[];
  seconds: number;
}) {
  const now = useNow(1000);
  return breakLabel(intervalSecondsLeft(events, now, seconds * 1000));
}
