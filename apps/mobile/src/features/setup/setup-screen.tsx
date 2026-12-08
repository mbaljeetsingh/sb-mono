import {
  courtLayout,
  isPartnerSlot,
  namesOnCourt,
  pickerTitle,
} from '@sb/court';
import { router } from 'expo-router';
import { History, Loader2, Play, UserRound } from 'lucide-react-native';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { toast } from '@/components/toast';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { missingNames } from '@/data/matches';
import { useCourtColors } from '@/lib/court-color';
import { useLayoutMode } from '@/lib/layout-mode';
import { useRecentPlayers } from '@/lib/recent-players';
import { cn } from '@/lib/utils';
import { CourtTools, CourtToolsRow } from '@/features/control/context-actions';
import { FormatRail } from './format-rail';
import { NamePicker } from './name-picker';
import { describeZone, SetupCourt } from './setup-court';
import { SportPicker } from './sport-picker';
import { useCreateMatch } from './use-create-match';
import { useRematch } from './use-rematch';
import { useSetup } from './use-setup';

// The app's mark, the same as its icon.
const LOGO = require('../../../assets/images/logo.png');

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
  const { view } = courtLayout(format.sport, isDoubles, orientation);
  const aspectRatio = view.w / view.h;

  const bar = (
    <View className="flex-row items-center gap-2">
      <Image
        source={LOGO}
        accessibilityLabel="Scoreboard"
        style={{ width: 36, height: 36, borderRadius: 9 }}
      />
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
  const court = (
    <SetupCourt
      setup={setup}
      sport={format.sport}
      orientation={orientation}
      colorId={colors[format.sport]}
    />
  );
  const missing = missingNames(isDoubles, players);
  // As on the match: the court tools just above the main action. Shown
  // from the start, disabled until a player is on court, so the screen says
  // what comes next and the court never moves.
  const tools = (
    <CourtToolsRow>
      <CourtTools
        onChangeEnds={setup.hasEnds ? setup.changeEnds : undefined}
        onSwitchServer={setup.switchServer}
        isDisabled={!setup.hasNames}
      />
    </CourtToolsRow>
  );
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
            {/* Top, level with the rail: a tall phone leaves its spare
                height above Start, not split around the court. */}
            <View className="flex-1">
              <View style={{ width: '100%', maxHeight: '100%', aspectRatio }}>
                {court}
              </View>
            </View>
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
          {tools}
          {start}
        </View>
      ) : (
        <View className="flex-1 flex-row gap-4 px-3 py-2">
          <View className="flex-1 gap-2">
            {court}
            {tools}
          </View>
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
