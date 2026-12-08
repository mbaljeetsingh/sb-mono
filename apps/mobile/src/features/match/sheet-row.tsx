import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// One row of the match sheet: an icon tile, a title and a hint, then either
// its own action (Open, Copy URL) or, when the whole row opens something, a
// chevron. Mirrors the web's sheet-row.

function Tile({
  icon,
  isDestructive,
}: {
  icon: LucideIcon;
  isDestructive?: boolean;
}) {
  return (
    <View className="size-11 items-center justify-center rounded-xl bg-muted">
      <Icon
        as={icon}
        size={20}
        className={isDestructive ? 'text-destructive' : undefined}
      />
    </View>
  );
}

function Label({
  title,
  hint,
  isDestructive,
}: {
  title: string;
  hint: string;
  isDestructive?: boolean;
}) {
  return (
    <View className="min-w-0 flex-1">
      <Text
        numberOfLines={1}
        className={cn(
          'text-base font-semibold',
          isDestructive && 'text-destructive'
        )}
      >
        {title}
      </Text>
      <Text numberOfLines={2} className="text-sm text-muted-foreground">
        {hint}
      </Text>
    </View>
  );
}

export function SheetRow({
  icon,
  title,
  hint,
  action,
  onPress,
  isDestructive = false,
  isLast = false,
  children,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  action?: ReactNode;
  /** The whole row opens something; drawn with a chevron. */
  onPress?: () => void;
  isDestructive?: boolean;
  isLast?: boolean;
  children?: ReactNode;
}) {
  return (
    <View className={cn('py-2', !isLast && 'border-b border-border')}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityHint={hint}
          onPress={onPress}
          className="flex-row items-center gap-3 py-1.5 active:opacity-70"
        >
          <Tile icon={icon} isDestructive={isDestructive} />
          <Label title={title} hint={hint} isDestructive={isDestructive} />
          <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
        </Pressable>
      ) : (
        <View className="flex-row items-center gap-3 py-1.5">
          <Tile icon={icon} />
          <Label title={title} hint={hint} />
          {action}
        </View>
      )}
      {children ? <View className="pt-1 pb-1.5 pl-14">{children}</View> : null}
    </View>
  );
}

/** The secondary pill a row's own action uses (Open, Copy URL); primary
 *  for the one main action of a sheet. */
export function RowAction({
  label,
  icon,
  accessibilityLabel,
  isPrimary = false,
  className,
  onPress,
}: {
  label: string;
  icon?: LucideIcon;
  accessibilityLabel?: string;
  isPrimary?: boolean;
  className?: string;
  onPress: () => void;
}) {
  const text = isPrimary ? 'text-primary-foreground' : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      className={cn(
        'h-11 flex-row items-center justify-center gap-2 rounded-xl px-4 active:opacity-80',
        isPrimary ? 'bg-primary' : 'bg-secondary',
        className
      )}
    >
      {icon && <Icon as={icon} size={18} className={text} />}
      <Text className={cn('text-[15px] font-semibold', text)}>{label}</Text>
    </Pressable>
  );
}

/** A quiet text action under a row ("Show its QR code"). */
export function TextAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-9 flex-row items-center gap-2 self-start active:opacity-70"
    >
      {icon && <Icon as={icon} size={16} className="text-muted-foreground" />}
      <Text className="text-sm font-medium text-muted-foreground">{label}</Text>
    </Pressable>
  );
}
