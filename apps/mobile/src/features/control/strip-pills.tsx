import {
  type GameScore,
  intervalSecondsLeft,
  type RacquetState,
} from '@sb/engine';
import type { MatchEvent } from '@sb/sync';
import { CloudOff, RefreshCw } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';

// The small read-outs around the court: finished games, the live / sync
// state and the scoreline's passing states (deuce, interval, squash's set
// choice). Mirrors apps/web's strip-pills.tsx.

const PILL =
  'h-8 shrink-0 flex-row items-center gap-2 rounded-full bg-muted px-3';
const PILL_TEXT = 'text-[13px] font-semibold tabular-nums';

/** "Game 1  18 to 21": each finished game, the winner's score in its colour.
 *  `latestOnly` (phones in portrait) keeps the last one, so it fits. */
export function GamesPill({
  games,
  unit,
  latestOnly = false,
}: {
  games: GameScore[];
  unit: string;
  latestOnly?: boolean;
}) {
  if (games.length === 0) return null;
  const word = unit === 'set' ? 'Set' : 'Game';
  const isOne = latestOnly || games.length === 1;
  const label = isOne ? `${word} ${games.length}` : `${word}s`;
  const shown = latestOnly ? games.slice(-1) : games;
  return (
    <View className={PILL}>
      <Text className={cn(PILL_TEXT, 'text-muted-foreground')}>{label}</Text>
      {shown.map((g, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: games are positional
        <View key={i} className="flex-row items-center gap-1.5">
          <Text className={cn(PILL_TEXT, g.a > g.b && 'text-team-a-text')}>
            {g.a}
          </Text>
          <Text className={cn(PILL_TEXT, 'text-muted-foreground')}>to</Text>
          <Text className={cn(PILL_TEXT, g.b > g.a && 'text-team-b-text')}>
            {g.b}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Live with a red dot (never colour alone), Final once over, or the sync
 *  queue while points wait to upload. */
export function LivePill({
  isOver,
  pending,
  isOnline,
}: {
  isOver: boolean;
  pending: number;
  isOnline: boolean;
}) {
  if (pending > 0) {
    return (
      <View className={PILL} accessibilityLabel={`${pending} waiting to sync`}>
        <Icon
          as={isOnline ? RefreshCw : CloudOff}
          size={14}
          className="text-warning"
        />
        <Text className={cn(PILL_TEXT, 'text-warning')}>
          {isOnline ? `Syncing ${pending}` : `Offline · ${pending}`}
        </Text>
      </View>
    );
  }
  return (
    <View className={PILL}>
      {!isOver && <View className="size-2 rounded-full bg-live" />}
      <Text className={PILL_TEXT}>{isOver ? 'Final' : 'Live'}</Text>
    </View>
  );
}

const BADGE = 'rounded-sm bg-warning-soft px-2 py-0.5';
const BADGE_TEXT =
  'text-[11px] font-bold tracking-wider text-warning uppercase';

/** Deuce, the interval clock and squash's set-one / set-two target. */
export function StatusBadges({
  state,
  events,
  setChoiceAt,
}: {
  state: RacquetState;
  events: readonly MatchEvent[];
  setChoiceAt: number;
}) {
  const hasTarget = state.gameTarget && !state.betweenGames && !state.matchOver;
  if (!state.isDeuce && !state.atInterval && !hasTarget) return null;
  return (
    <View className="flex-row items-center gap-1.5">
      {state.isDeuce && (
        <View className={BADGE}>
          <Text className={BADGE_TEXT}>Deuce</Text>
        </View>
      )}
      {state.atInterval && <IntervalBadge events={events} />}
      {hasTarget && (
        <View className={BADGE}>
          <Text className={BADGE_TEXT}>
            {state.gameTarget === setChoiceAt + 2 ? 'Set two' : 'Set one'} · to{' '}
            {state.gameTarget}
          </Text>
        </View>
      )}
    </View>
  );
}

/** The 60 s mid-game interval umpires run to; its own component so the
 *  per-second tick re-renders only this badge. */
function IntervalBadge({ events }: { events: readonly MatchEvent[] }) {
  const now = useNow(1000);
  const left = intervalSecondsLeft(events, now);
  const isOver = left !== null && left <= 0;
  const clock =
    left !== null && left > 0
      ? ` · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
      : '';
  return (
    <View className={cn(BADGE, isOver && 'bg-danger-soft')}>
      <Text className={cn(BADGE_TEXT, isOver && 'text-danger')}>
        {isOver ? 'Interval over' : `Interval${clock}`}
      </Text>
    </View>
  );
}
