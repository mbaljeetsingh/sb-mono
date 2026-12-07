import { router, useCanGoBack } from 'expo-router';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/** The viewer's and the result's top row: back (when there's somewhere to
 *  go), the status pill, and one action. */
export function ScreenTop({
  pill,
  action,
}: {
  pill: ReactNode;
  action: { icon: LucideIcon; label: string; onPress: () => void };
}) {
  const canGoBack = useCanGoBack();
  return (
    <View className="flex-row items-center gap-2">
      {canGoBack && (
        <RoundButton
          icon={ChevronLeft}
          label="Back"
          onPress={() => router.back()}
        />
      )}
      <View className="h-10 flex-row items-center gap-2 self-start rounded-full bg-muted px-4">
        {pill}
      </View>
      <View className="flex-1" />
      <RoundButton {...action} />
    </View>
  );
}

export function PillText({ children }: { children: string }) {
  return <Text className="text-[15px] font-semibold">{children}</Text>;
}

function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="size-11 items-center justify-center rounded-full active:bg-accent"
    >
      <Icon as={icon} size={22} />
    </Pressable>
  );
}

/** A big bottom action (Show on a TV, Rematch, Share). */
export function BigButton({
  icon,
  label,
  variant = 'secondary',
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  onPress: () => void;
}) {
  const isPrimary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={
        variant === 'ghost'
          ? 'h-11 flex-row items-center justify-center gap-2 rounded-xl px-3 active:bg-accent'
          : `h-14 flex-1 flex-row items-center justify-center gap-2 rounded-2xl active:opacity-85 ${
              isPrimary
                ? 'bg-primary'
                : variant === 'outline'
                  ? 'border border-border'
                  : 'bg-secondary'
            }`
      }
    >
      <Icon
        as={icon}
        size={20}
        className={isPrimary ? 'text-primary-foreground' : undefined}
      />
      <Text
        className={`text-base font-semibold ${isPrimary ? 'text-primary-foreground' : ''}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
