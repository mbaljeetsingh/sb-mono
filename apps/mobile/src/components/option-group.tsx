import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// A segmented choice: a stack of options (the setup rail's points and
// best-of) or a row. One is always selected.

export function OptionGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  direction = 'column',
  textClassName,
}: {
  label: string;
  options: { value: T; label: string; hint?: string }[];
  value: T;
  onChange: (value: T) => void;
  direction?: 'column' | 'row';
  textClassName?: string;
}) {
  const isColumn = direction === 'column';
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className={cn(
        'overflow-hidden rounded-2xl border border-border',
        isColumn ? 'flex-col' : 'flex-row'
      )}
    >
      {options.map((option, i) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={option.hint ?? option.label}
            onPress={() => onChange(option.value)}
            className={cn(
              'h-11 items-center justify-center px-1 active:bg-accent',
              !isColumn && 'flex-1',
              i > 0 &&
                (isColumn
                  ? 'border-t border-border'
                  : 'border-l border-border'),
              isSelected && 'bg-secondary'
            )}
          >
            <Text
              numberOfLines={1}
              className={cn(
                'font-bold',
                isSelected ? 'text-foreground' : 'text-foreground/90',
                textClassName
              )}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** "POINTS", "BEST OF": a small caps label over a group. */
export function SectionLabel({ children }: { children: string }) {
  return (
    <Text className="mb-2 text-xs font-bold tracking-widest text-muted-foreground uppercase">
      {children}
    </Text>
  );
}
