import { Pressable } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A form's full-width action: primary (Save, Sign in) or secondary. */
export function FormButton({
  label,
  isPrimary = false,
  isDisabled = false,
  onPress,
}: {
  label: string;
  isPrimary?: boolean;
  isDisabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className={cn(
        'h-12 flex-1 items-center justify-center rounded-xl active:opacity-85',
        isPrimary ? 'bg-primary' : 'bg-secondary',
        isDisabled && 'opacity-60'
      )}
    >
      <Text
        className={cn(
          'text-[15px] font-semibold',
          isPrimary && 'text-primary-foreground'
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}
