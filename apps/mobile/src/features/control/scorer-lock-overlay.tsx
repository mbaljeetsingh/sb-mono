import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// Dims the court and takes its taps when this device may not score right now.
// The score stays visible underneath, so a watcher still follows the match.

function Overlay({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="absolute inset-0 z-30 items-center justify-center bg-background/55">
      <View className="max-w-72 items-center gap-3 rounded-lg border border-border-strong bg-background/95 px-4 py-3 shadow-xl">
        <Text className="text-[11px] font-bold tracking-wider text-fg-muted uppercase">
          {title}
        </Text>
        {children}
      </View>
    </View>
  );
}

function OverlayButton({
  label,
  isPrimary,
  onPress,
}: {
  label: string;
  isPrimary: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={cn(
        'h-11 items-center justify-center rounded-xl px-4 active:opacity-85',
        isPrimary ? 'bg-primary' : 'border border-border'
      )}
    >
      <Text
        className={cn(
          'text-sm font-semibold',
          isPrimary && 'text-primary-foreground'
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Another device holds the active-scorer slot. */
export function TakeOverOverlay({ onClaim }: { onClaim: () => void }) {
  return (
    <Overlay title="Another device is scoring">
      <OverlayButton
        label="Score from this device"
        isPrimary
        onPress={onClaim}
      />
      <Text className="text-center text-[11px] text-fg-subtle">
        Taking over disables scoring on the other device until they reclaim it.
      </Text>
    </Overlay>
  );
}

/** No write access: an owned match without a valid co-scorer link, or one
 *  that ended, which closes co-scorer links. */
export function ViewOnlyOverlay({ onWatch }: { onWatch: () => void }) {
  return (
    <Overlay title="View only">
      <Text className="text-center text-xs text-fg-muted">
        You don't have permission to score this match. Ask the owner for a
        co-scorer link.
      </Text>
      <OverlayButton
        label="Watch live instead"
        isPrimary={false}
        onPress={onWatch}
      />
    </Overlay>
  );
}
