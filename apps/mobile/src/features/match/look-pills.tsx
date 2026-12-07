import { looksFor } from '@sb/themes-react/catalog';
import type { ThemeSurface } from '@sb/themes-react';
import { Check } from 'lucide-react-native';
import { Pressable, ScrollView } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** The looks for one surface as a row of pills; tap one to use it. Names
 *  only: the looks are web components, previewed under "All looks" on the
 *  web. */
export function LookPills({
  surface,
  value,
  onPick,
}: {
  surface: ThemeSurface;
  value: string;
  onPick: (id: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={surface === 'overlay' ? 'Overlay look' : 'TV look'}
      contentContainerClassName="gap-2 py-0.5"
    >
      {looksFor(surface).map((look) => {
        const isOn = look.id === value;
        return (
          <Pressable
            key={look.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: isOn }}
            onPress={() => onPick(look.id)}
            className={cn(
              'h-11 flex-row items-center gap-1.5 rounded-full border px-4 active:opacity-80',
              isOn ? 'border-foreground bg-accent' : 'border-border'
            )}
          >
            {isOn && <Icon as={Check} size={16} />}
            <Text className="text-[15px] font-medium">{look.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
