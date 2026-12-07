/**
 * A bare /m/[id]/control: two tap zones, undo, the score from useMatchState.
 * Keeps the screen awake while open. A placeholder for the redesign.
 */
import {
  type RacquetConfig,
  type RacquetState,
  type SideId,
  applyRacquetUndo,
  pointLabel,
} from '@sb/engine';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { Undo2 } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export function ControlScreen({ matchId }: { matchId: string }) {
  useKeepAwake();
  const { state, config, events, loaded, pendingCount, append, replace } =
    useMatchState(matchId);
  const { status, deleted, meta, names, scorer } = useMatchRow(matchId);
  useSeedMatchStart(
    matchId,
    loaded && status === 'ready',
    events.length,
    scorer.isActive,
    () =>
      append({
        type: 'match.start',
        serverSide: 'A',
        serverCourt: 'right',
        isDoubles: meta.isDoubles,
      })
  );

  if (status === 'missing' || deleted)
    return (
      <View className="flex-1 items-center justify-center p-6">
        <Text selectable className="text-center text-muted-foreground">
          This match doesn't exist (any more).
        </Text>
      </View>
    );
  if (!loaded) return <ActivityIndicator className="flex-1" />;

  const canTap =
    scorer.isActive && !state.matchOver && !state.timeout && !state.suspended;
  const canUndo =
    scorer.isActive && events.some((e) => e.type !== 'match.start');

  const score = (side: SideId) => {
    if (!canTap) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    append({ type: 'point', side });
  };
  const undo = () => {
    if (!canUndo) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    replace(applyRacquetUndo([...events]));
  };

  return (
    <View className="flex-1 gap-3 p-3">
      <TapZone
        side="A"
        name={names.teamNames.a}
        state={state}
        config={config}
        disabled={!canTap}
        onPress={score}
      />
      <TapZone
        side="B"
        name={names.teamNames.b}
        state={state}
        config={config}
        disabled={!canTap}
        onPress={score}
      />
      <View className="flex-row items-center justify-between gap-3 pb-6">
        <Text variant="muted" accessibilityLiveRegion="polite">
          {statusLine(state, scorer.isActive, pendingCount)}
        </Text>
        <Button
          variant="outline"
          size="lg"
          disabled={!canUndo}
          onPress={undo}
          accessibilityLabel="Undo last point"
        >
          <Icon as={Undo2} size={18} />
          <Text>Undo</Text>
        </Button>
      </View>
    </View>
  );
}

/**
 * Write the opening match.start once this device knows the match is empty:
 * after the first reconcile and the row have loaded, never before (a
 * co-scorer's events may still be on their way, and match.start resets the
 * score). Once per match id, so a re-run before the append lands can't double it.
 */
function useSeedMatchStart(
  matchId: string,
  isReady: boolean,
  eventCount: number,
  isActive: boolean,
  seed: () => void
) {
  const seededFor = useRef<string | null>(null);
  useEffect(() => {
    if (
      !isReady ||
      eventCount !== 0 ||
      !isActive ||
      seededFor.current === matchId
    )
      return;
    seededFor.current = matchId;
    seed();
  }, [matchId, isReady, eventCount, isActive, seed]);
}

function statusLine(state: RacquetState, isActive: boolean, pending: number) {
  if (!isActive) return 'Another device is scoring';
  if (state.matchOver)
    return `Final · ${state.winner === 'A' ? 'Side A' : 'Side B'} wins`;
  if (pending > 0) return `${pending} waiting to sync`;
  return 'Synced';
}

function TapZone({
  side,
  name,
  state,
  config,
  disabled,
  onPress,
}: {
  side: SideId;
  name: string;
  state: RacquetState;
  config: RacquetConfig;
  disabled: boolean;
  onPress: (side: SideId) => void;
}) {
  const key = side === 'A' ? 'a' : 'b';
  const current = state.betweenGames
    ? { a: 0, b: 0 }
    : (state.games.at(-1) ?? { a: 0, b: 0 });
  const big =
    config.scoring === 'tennis'
      ? pointLabel(
          state.betweenGames ? { a: 0, b: 0 } : state.points,
          side,
          state.inTiebreak,
          config
        )
      : String(current[key]);
  const isServing = !state.matchOver && state.servingSide === side;
  const unit = config.scoring === 'tennis' ? 'Sets' : 'Games';
  return (
    // A full-area tap zone: custom geometry, so a Pressable rather than Button.
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Point to ${name || `side ${side}`}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onPress(side)}
      className={cn(
        'flex-1 items-center justify-center gap-2 rounded-2xl',
        side === 'A'
          ? 'bg-team-a-soft active:bg-team-a/30'
          : 'bg-team-b-soft active:bg-team-b/30'
      )}
    >
      <Text className="text-lg font-semibold">
        {name || `Side ${side}`}
        {isServing ? ' •' : ''}
      </Text>
      <Text
        className={cn(
          'text-score-xl font-bold',
          side === 'A' ? 'text-team-a' : 'text-team-b'
        )}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {big}
      </Text>
      <Text variant="muted">
        {unit} {state.gamesWon[key]}
        {config.scoring === 'tennis' ? ` · Games ${current[key]}` : ''}
      </Text>
    </Pressable>
  );
}
