import { looksFor } from '@sb/themes-react/catalog';
import type { ThemeSurface } from '@sb/themes-react';
import { Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const SURFACES: { surface: ThemeSurface; label: string }[] = [
  { surface: 'overlay', label: 'OBS overlay' },
  { surface: 'scoreboard', label: 'TV scoreboard' },
];

/** Every look for the overlay and the TV, by name and what it's for. */
export function LooksSheet({
  isOpen,
  onClose,
  value,
  onPick,
}: {
  isOpen: boolean;
  onClose: () => void;
  value: Record<ThemeSurface, string>;
  onPick: (surface: ThemeSurface, id: string) => void;
}) {
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Looks"
      description="Synced live to every screen showing this match."
    >
      {SURFACES.map(({ surface, label }) => (
        <View key={surface} className="gap-2">
          <Text className="text-xs font-bold tracking-widest text-muted-foreground uppercase">
            {label}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={label}
            className="overflow-hidden rounded-2xl bg-muted/60"
          >
            {looksFor(surface).map((look, i) => {
              const isOn = look.id === value[surface];
              return (
                <Pressable
                  key={look.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isOn }}
                  accessibilityLabel={look.name}
                  onPress={() => onPick(surface, look.id)}
                  className={cn(
                    'flex-row items-center gap-3 px-4 py-3 active:opacity-70',
                    i > 0 && 'border-t border-border'
                  )}
                >
                  <View className="min-w-0 flex-1">
                    <Text className="text-base font-semibold">{look.name}</Text>
                    <Text
                      numberOfLines={2}
                      className="text-sm text-muted-foreground"
                    >
                      {look.description}
                    </Text>
                  </View>
                  <View className="size-6 items-center justify-center">
                    {isOn && (
                      <Icon as={Check} size={20} className="text-primary" />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </Sheet>
  );
}
