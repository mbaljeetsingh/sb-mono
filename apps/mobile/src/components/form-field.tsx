import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';

import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A labelled text input with an optional note or error under it. */
export function FormField({
  label,
  labelAside,
  description,
  error,
  className,
  ...input
}: ComponentProps<typeof Input> & {
  label: string;
  labelAside?: ReactNode;
  description?: string;
  error?: string;
}) {
  return (
    <View className={cn('gap-2', className)}>
      <View className="flex-row items-center justify-between gap-2">
        <Text nativeID={`label-${label}`} className="text-sm font-semibold">
          {label}
        </Text>
        {labelAside}
      </View>
      <Input
        accessibilityLabel={label}
        aria-invalid={!!error}
        className="h-12 rounded-xl border-0 bg-muted px-4 text-base"
        {...input}
      />
      {error ? (
        <Text className="text-sm text-destructive">{error}</Text>
      ) : description ? (
        <Text className="text-sm text-muted-foreground">{description}</Text>
      ) : null}
    </View>
  );
}
