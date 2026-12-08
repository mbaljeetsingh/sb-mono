import { COURT_COLORS, type CourtSport } from '@sb/court';
import { Check, Palette } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { tokenColor } from '@/features/court/court-paint';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { SheetRow } from './sheet-row';

export type CourtColorPick = {
  sport: CourtSport;
  /** This device's pick for the sport; the sport's default when unset. */
  value: string | undefined;
  onPick: (variantId: string) => void;
};

/** The mat colour on this device's court; other screens keep their own. */
export function CourtColorRow({ sport, value, onPick }: CourtColorPick) {
  const palette = useColors();
  const variants = COURT_COLORS[sport];
  const chosen = variants.find((v) => v.id === value)?.id ?? variants[0]?.id;
  return (
    <SheetRow
      icon={Palette}
      title="Court colour"
      hint="On this device only"
      isLast
    >
      <View className="flex-row flex-wrap gap-2">
        {variants.map((v) => (
          <Pressable
            key={v.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: v.id === chosen }}
            onPress={() => onPick(v.id)}
            className={cn(
              'h-11 flex-row items-center gap-2.5 rounded-xl border px-3',
              v.id === chosen ? 'border-foreground' : 'border-border'
            )}
          >
            <View
              className="size-5 rounded-md border border-border"
              style={{ backgroundColor: tokenColor(palette, v.mat) }}
            />
            <Text className="text-sm font-medium">{v.label}</Text>
            {v.id === chosen && <Icon as={Check} size={16} />}
          </Pressable>
        ))}
      </View>
    </SheetRow>
  );
}
