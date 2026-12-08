import {
  courtLayout,
  isPartnerSlot,
  namesOnCourt,
  pickerTitle,
} from '@sb/court';
import { router } from 'expo-router';
import { History, Loader2, Play, UserRound } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { toast } from '@/components/toast';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { missingNames } from '@/data/matches';
import { useCourtColors } from '@/lib/court-color';
import { useLayoutMode } from '@/lib/layout-mode';
import { useRecentPlayers } from '@/lib/recent-players';
import { ChangeEndsAction } from '@/features/control/context-actions';
import { cn } from '@/lib/utils';
import { FormatRail } from './format-rail';
import { NamePicker } from './name-picker';
import { describeZone, SetupCourt } from './setup-court';
import { SportPicker } from './sport-picker';
import { useCreateMatch } from './use-create-match';
import { useRematch } from './use-rematch';
import { useSetup } from './use-setup';

/**
 * / as the Floor setup: the sport, the court to put players on, the format
 * beside it, then Start. The format comes back from the last match on this
 * device; names never do (the picker offers them). `rematchId` fills the
 * court from a finished match.
 */
export function SetupScreen({ rematchId }: { rematchId?: string }) {
  const setup = useSetup(useRematch(rematchId));
  const recent = useRecentPlayers();
  const { create, isCreating } = useCreateMatch(recent.remember);
  const { orientation } = useLayoutMode();
  const { colors } = useCourtColors();
  const { format, editing, players, isDoubles } = setup;
  const isPortrait = orientation === 'portrait';

  const bar = (
    <View className="flex-row items-center gap-2">
      <SportPicker value={format.sport} onChange={setup.setSport} />
      <View className="flex-1" />
      <IconButton label="History" onPress={() => router.push('/history')}>
        <Icon as={History} size={20} />
      </IconButton>
      <IconButton label="Profile" onPress={() => router.push('/profile')}>
        <Icon as={UserRound} size={20} />
      </IconButton>
    </View>
  );
  // Change ends sits right under the court, as it does on the match: the
  // court's box takes the drawing's shape, so the button meets its edge.
  const { view } = courtLayout(format.sport, isDoubles, orientation);
  const court = (
    <View className="min-h-0 flex-1 justify-center gap-3">
      <View
        className="min-h-0 w-full shrink"
        style={{ aspectRatio: view.w / view.h }}
      >
        <SetupCourt
          setup={setup}
          sport={format.sport}
          orientation={orientation}
          colorId={colors[format.sport]}
        />
      </View>
      {/* Right-aligned as on the match, and its row is always kept, so the
          court doesn't move when the first name brings it in. */}
      <View
        className={cn(
          'flex-row justify-end',
          !setup.canChangeEnds && 'opacity-0'
        )}
        pointerEvents={setup.canChangeEnds ? 'auto' : 'none'}
        accessibilityElementsHidden={!setup.canChangeEnds}
        importantForAccessibility={
          setup.canChangeEnds ? 'auto' : 'no-hide-descendants'
        }
      >
        <ChangeEndsAction onPress={setup.changeEnds} />
      </View>
    </View>
  );
  const missing = missingNames(isDoubles, players);
  const start = (
    <StartButton
      label={
        isCreating
          ? 'Creating…'
          : missing.length === 0
            ? 'Start match'
            : isDoubles
              ? 'Add all four players to start'
              : 'Add both players to start'
      }
      isReady={missing.length === 0}
      isBusy={isCreating}
      onPress={() => create(setup)}
    />
  );

  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={['top', 'bottom', 'left', 'right']}
    >
      {isPortrait ? (
        <View className="flex-1 gap-3 px-3 pt-2 pb-2">
          {bar}
          <View className="min-h-0 flex-1 flex-row gap-3">
            {court}
            <ScrollView
              className="w-24 grow-0"
              showsVerticalScrollIndicator={false}
            >
              <FormatRail
                format={format}
                setFormat={setup.setFormat}
                direction="column"
              />
            </ScrollView>
          </View>
          {start}
        </View>
      ) : (
        <View className="flex-1 flex-row gap-4 px-3 py-2">
          {court}
          <View className="w-72 gap-4">
            {bar}
            <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
              <FormatRail
                format={format}
                setFormat={setup.setFormat}
                direction="row"
              />
            </ScrollView>
            {start}
          </View>
        </View>
      )}
      {editing && (
        <NamePicker
          key={`${editing.slot}:${setup.currentName(editing.slot)}`}
          isOpen
          title={pickerTitle(editing.slot, players, isDoubles)}
          description={describeZone(editing.zone, format.sport === 'squash')}
          initialName={setup.currentName(editing.slot)}
          recentNames={recent.names}
          exclude={namesOnCourt(
            players,
            isDoubles || isPartnerSlot(editing.slot),
            editing.slot
          )}
          onPick={(name) => setup.place(editing.slot, name)}
          onForget={(name) => {
            const snapshot = recent.remove(name);
            toast(`Removed ${name}`, {
              label: 'Undo',
              onPress: () => recent.restore(snapshot),
            });
          }}
          onRemove={
            setup.currentName(editing.slot)
              ? () => setup.clear(editing.slot)
              : undefined
          }
          onClose={setup.close}
        />
      )}
    </SafeAreaView>
  );
}

function IconButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="size-11 items-center justify-center rounded-full bg-secondary active:opacity-80"
    >
      {children}
    </Pressable>
  );
}

/** Start, which says what's missing until every box on court is filled. */
function StartButton({
  label,
  isReady,
  isBusy,
  onPress,
}: {
  label: string;
  isReady: boolean;
  isBusy: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !isReady || isBusy }}
      disabled={!isReady || isBusy}
      onPress={onPress}
      className={cn(
        'h-13 flex-row items-center justify-center gap-2 rounded-2xl active:opacity-90',
        isReady ? 'bg-primary' : 'bg-secondary'
      )}
    >
      <Icon
        as={isBusy ? Loader2 : Play}
        size={20}
        className={
          isReady ? 'text-primary-foreground' : 'text-muted-foreground'
        }
      />
      <Text
        className={cn(
          'text-[17px] font-semibold',
          isReady ? 'text-primary-foreground' : 'text-muted-foreground'
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}
