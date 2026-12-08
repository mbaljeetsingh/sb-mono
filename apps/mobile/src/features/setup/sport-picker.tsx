import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { Sheet } from '@/components/sheet';
import { SportIcon } from '@/components/sport-icon';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { SPORTS, type SportId, sportLabel } from '@/lib/sports';
import { useColors } from '@/lib/theme';

/** The sport, as a pill over the court: the first decision on setup. */
export function SportPicker({
  value,
  onChange,
}: {
  value: SportId;
  onChange: (sport: SportId) => void;
}) {
  const c = useColors();
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sport: ${sportLabel(value)}`}
        onPress={() => setOpen(true)}
        className="h-11 flex-row items-center gap-2 rounded-full bg-secondary pr-3.5 pl-3 active:opacity-80"
      >
        <SportIcon sport={value} size={20} color={c.foreground} />
        <Text className="text-[17px] font-semibold">{sportLabel(value)}</Text>
        <Icon as={ChevronDown} size={16} className="text-muted-foreground" />
      </Pressable>
      <Sheet isOpen={isOpen} onClose={() => setOpen(false)} title="Sport">
        {SPORTS.map((s) => (
          <Pressable
            key={s.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: s.id === value }}
            onPress={() => {
              onChange(s.id);
              setOpen(false);
            }}
            className="h-13 flex-row items-center gap-3 rounded-xl px-2 active:bg-accent"
          >
            <SportIcon sport={s.id} size={22} color={c.foreground} />
            <Text className="flex-1 text-[17px] font-medium">{s.label}</Text>
            {s.id === value && (
              <Icon as={Check} size={20} className="text-primary" />
            )}
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}
