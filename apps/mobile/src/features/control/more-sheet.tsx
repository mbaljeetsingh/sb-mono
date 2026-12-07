import { COURT_COLORS, type CourtSport } from '@sb/court';
import { ArrowLeftRight, Check, House, PencilLine } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Icon } from '@/components/ui/icon';
import { tokenColor } from '@/features/court/court-paint';
import { Text } from '@/components/ui/text';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

// The "…" menu on the scoring strip: this phone's court colour, the ends
// flip, score correction and the way home. The web shows it as a dropdown;
// a sheet is the native shape for a short menu with a picker in it.

export function MoreSheet({
  isOpen,
  onClose,
  sport,
  colorId,
  canScore,
  onPickColor,
  onChangeEnds,
  onCorrect,
  onHome,
}: {
  isOpen: boolean;
  onClose: () => void;
  sport: CourtSport;
  colorId: string | undefined;
  canScore: boolean;
  onPickColor: (id: string) => void;
  onChangeEnds?: () => void;
  onCorrect: () => void;
  onHome: () => void;
}) {
  const palette = useColors();
  const variants = COURT_COLORS[sport];
  const chosen = variants.find((v) => v.id === colorId)?.id ?? variants[0]?.id;
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="Court">
      <View className="gap-2">
        <Text className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          Court colour on this phone
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {variants.map((v) => (
            <Pressable
              key={v.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: v.id === chosen }}
              onPress={() => onPickColor(v.id)}
              className={cn(
                'h-12 flex-row items-center gap-2.5 rounded-xl border px-3',
                v.id === chosen ? 'border-foreground' : 'border-border'
              )}
            >
              <View
                className="size-6 rounded-md border border-border"
                style={{ backgroundColor: tokenColor(palette, v.mat) }}
              />
              <Text className="text-sm font-medium">{v.label}</Text>
              {v.id === chosen && <Icon as={Check} size={16} />}
            </Pressable>
          ))}
        </View>
      </View>
      <View className="gap-2">
        {onChangeEnds && (
          <Row
            icon={ArrowLeftRight}
            label="Change ends"
            onPress={run(onChangeEnds)}
          />
        )}
        {canScore && (
          <Row
            icon={PencilLine}
            label="Correct the score"
            onPress={run(onCorrect)}
          />
        )}
        <Row icon={House} label="New match" onPress={run(onHome)} />
      </View>
    </Sheet>
  );
}

function Row({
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
      onPress={onPress}
      className="h-14 flex-row items-center gap-3 rounded-2xl bg-secondary px-4 active:opacity-80"
    >
      <Icon as={icon} size={20} />
      <Text className="text-base font-semibold">{label}</Text>
    </Pressable>
  );
}
