import { completedGames, type RacquetState, type SideId } from '@sb/engine';
import { Trophy } from 'lucide-react-native';
import { View } from 'react-native';

import { SportIcon } from '@/components/sport-icon';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const NUMS = { fontVariant: ['tabular-nums' as const] };

/**
 * Teams, finished games and the live score, as on a TV graphic: one row per
 * team with its colour bar, the server's sport icon and the game columns.
 * Once over, the columns are the games and the winner carries a trophy.
 */
export function ScoreCard({
  state,
  sport,
  unit,
  names,
  current,
}: {
  state: RacquetState;
  sport: string;
  unit: string;
  names: Record<SideId, string>;
  /** The live score as displayed (tennis: 15, 30, Ad); ignored once over. */
  current: Record<SideId, string>;
}) {
  const colors = useColors();
  const past = state.matchOver ? state.games : completedGames(state);
  const word = unit === 'set' ? 'Set' : 'Game';
  const hasLive = !state.matchOver;
  // Three or more columns don't fit "Game 1" on a phone: number them.
  const isTight = past.length + (hasLive ? 1 : 0) > 2;
  const heading = (n: number) => (isTight ? String(n) : `${word} ${n}`);
  const pastW = isTight ? 'w-11' : 'w-16';

  return (
    <View className="gap-1 rounded-3xl bg-card px-5 py-4">
      <View
        className="flex-row items-end"
        importantForAccessibility="no-hide-descendants"
      >
        <View className="flex-1" />
        {past.map((_, i) => (
          <Text
            // biome-ignore lint/suspicious/noArrayIndexKey: games are positional
            key={i}
            className={cn(pastW, 'text-center text-sm text-muted-foreground')}
          >
            {heading(i + 1)}
          </Text>
        ))}
        {hasLive && (
          <Text className="w-20 text-right text-sm text-muted-foreground">
            {heading(state.games.length)}
          </Text>
        )}
      </View>
      {(['A', 'B'] as const).map((side) => {
        const k = side === 'A' ? 'a' : 'b';
        const isServing = hasLive && state.servingSide === side;
        const isWinner = state.matchOver && state.winner === side;
        const games = past.map((g) => `${g[k]}`).join(', ');
        return (
          <View
            key={side}
            accessible
            accessibilityLabel={`${names[side]}${isServing ? ', serving' : ''}${isWinner ? ', winner' : ''}. ${games ? `Games ${games}. ` : ''}${hasLive ? `Now ${current[side]}` : ''}`}
            className="min-h-14 flex-row items-center"
          >
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <View
                className={cn(
                  'h-9 w-1.5 rounded-full',
                  side === 'A' ? 'bg-team-a-fill' : 'bg-team-b-fill'
                )}
              />
              <Text numberOfLines={1} className="shrink text-xl font-bold">
                {names[side]}
              </Text>
              {isServing && (
                <SportIcon sport={sport} size={24} color={colors.foreground} />
              )}
              {isWinner && (
                <Icon as={Trophy} size={20} className="text-success" />
              )}
            </View>
            {past.map((g, i) => {
              const isWon = g[k] > g[k === 'a' ? 'b' : 'a'];
              return (
                <Text
                  // biome-ignore lint/suspicious/noArrayIndexKey: games are positional
                  key={i}
                  style={NUMS}
                  className={cn(
                    pastW,
                    'text-center text-xl',
                    isWon ? 'font-bold' : 'text-muted-foreground'
                  )}
                >
                  {g[k]}
                </Text>
              );
            })}
            {hasLive && (
              <Text
                style={NUMS}
                className="w-20 text-right text-5xl leading-none font-extrabold"
              >
                {current[side]}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}
