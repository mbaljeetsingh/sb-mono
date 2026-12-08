import type { PartnerSwap, SideId } from '@sb/engine';
import { ArrowLeftRight, Repeat } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// The choices that are only open for a moment: before the first rally (ends,
// first server, which partner starts right), when ends are due, squash's
// service box at the start of a hand and its set-one / set-two call at 8-all.
// Centred under the court, each button growing to share the row; the
// layouts keep a row for them whether shown or not, so the court never
// jumps when they come and go.

export type ContextModel = {
  isPreMatch: boolean;
  /** Offer the ends swap: before play, at a game's start, or when due. */
  showEnds: boolean;
  isEndsChangeDue: boolean;
  serveFirstName: string;
  serveBox: 'left' | 'right' | null;
  setChoice: { chooser: string; at: number } | null;
  partnerSwaps: PartnerSwap[];
};

export type ContextHandlers = {
  onSwapEnds: () => void;
  onSwapServer: () => void;
  onServeBox: () => void;
  onSetChoice: (to: number) => void;
  onSwapPartners: (side: SideId) => void;
};

const hasContextActions = (m: ContextModel) =>
  m.showEnds ||
  m.isPreMatch ||
  !!m.serveBox ||
  !!m.setChoice ||
  m.partnerSwaps.length > 0;

export function ContextActions({
  model,
  on,
}: {
  model: ContextModel;
  on: ContextHandlers;
}) {
  if (!hasContextActions(model)) return null;
  const { setChoice } = model;
  return (
    <CourtToolsRow>
      <CourtTools
        onChangeEnds={model.showEnds ? on.onSwapEnds : undefined}
        isEndsDue={model.isEndsChangeDue}
        onSwitchServer={model.isPreMatch ? on.onSwapServer : undefined}
        nextServer={model.serveFirstName}
      />
      {model.serveBox && (
        <Action
          icon={ArrowLeftRight}
          label={`Serve from ${model.serveBox} box`}
          onPress={on.onServeBox}
        />
      )}
      {setChoice && (
        <>
          <Text className="w-full text-center text-xs font-semibold text-muted-foreground">
            {setChoice.at}-all. {setChoice.chooser} chooses
          </Text>
          {[1, 2].map((n) => (
            <Action
              key={n}
              label={`Set ${n === 1 ? 'one' : 'two'}, to ${setChoice.at + n}`}
              onPress={() => on.onSetChoice(setChoice.at + n)}
            />
          ))}
        </>
      )}
      {model.partnerSwaps.map(({ side, label }) => (
        <Action
          key={side}
          icon={ArrowLeftRight}
          iconClassName={side === 'A' ? 'text-team-a-text' : 'text-team-b-text'}
          label={label}
          onPress={() => on.onSwapPartners(side)}
        />
      ))}
    </CourtToolsRow>
  );
}

/** The court's own controls, set before play: which end each team takes and
 *  who serves first. One look on setup and on the match. */
export function CourtTools({
  onChangeEnds,
  isEndsDue = false,
  onSwitchServer,
  nextServer,
  isDisabled = false,
}: {
  /** Absent when not on offer (squash, mid-game). */
  onChangeEnds?: () => void;
  /** The rules call for the change now: stronger, and says so. */
  isEndsDue?: boolean;
  /** Absent once play has started. */
  onSwitchServer?: () => void;
  /** Named in the hint: who would serve after switching. */
  nextServer?: string;
  /** Setup before any player is on court: shown, waiting to be used. */
  isDisabled?: boolean;
}) {
  return (
    <>
      {onChangeEnds && (
        <Action
          icon={ArrowLeftRight}
          label={isEndsDue ? 'Change ends now' : 'Change ends'}
          isStrong={isEndsDue}
          isDisabled={isDisabled}
          onPress={onChangeEnds}
        />
      )}
      {onSwitchServer && (
        <Action
          icon={Repeat}
          label="Switch server"
          hint={
            nextServer ? `Hand the first serve to ${nextServer}` : undefined
          }
          isDisabled={isDisabled}
          onPress={onSwitchServer}
        />
      )}
    </>
  );
}

/** Centred and full width, kept at one button's height when empty. */
export function CourtToolsRow({ children }: { children: React.ReactNode }) {
  return (
    <View className="min-h-11 w-full flex-row flex-wrap items-center justify-center gap-2">
      {children}
    </View>
  );
}

function Action({
  icon,
  iconClassName,
  label,
  hint,
  isStrong = false,
  isDisabled = false,
  onPress,
}: {
  icon?: LucideIcon;
  iconClassName?: string;
  label: string;
  hint?: string;
  isStrong?: boolean;
  isDisabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className={cn(
        'h-11 max-w-80 min-w-0 grow flex-row items-center justify-center gap-2 rounded-xl px-3 active:opacity-80',
        isStrong ? 'bg-secondary' : 'border border-border',
        isDisabled && 'opacity-40'
      )}
    >
      {icon && <Icon as={icon} size={16} className={iconClassName} />}
      <Text numberOfLines={1} className="shrink text-sm font-medium">
        {label}
      </Text>
    </Pressable>
  );
}
