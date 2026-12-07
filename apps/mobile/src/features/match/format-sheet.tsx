import {
  formatDetail,
  formatHeadline,
  getPreset,
  presetsForSport,
  type ScoringMode,
  type SportPresetId,
  unitNoun,
} from '@sb/engine';
import type { MatchFormat } from '@sb/sync';
import { useMatchRow } from '@sb/sync/react';
import { Minus, Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { FormButton } from '@/components/form-button';
import { OptionGroup, SectionLabel } from '@/components/option-group';
import { Sheet } from '@/components/sheet';
import { toast } from '@/components/toast';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const MAX_GAMES_TO_WIN = 6;

/** Change a match's scoring preset and length mid-match; the engine
 *  recomputes the score from the log. */
export function FormatSheet({
  matchId,
  isOpen,
  onClose,
  scoringLockedTo,
}: {
  matchId: string;
  isOpen: boolean;
  onClose: () => void;
  /** Once play has started, only presets with this scoring mode: switching
   *  mode would rescore every rally. */
  scoringLockedTo?: ScoringMode;
}) {
  const { format, updateFormat } = useMatchRow(matchId);
  const active = getPreset(format.preset);
  const all = presetsForSport(active.sport);
  const options = scoringLockedTo
    ? all.filter((p) => p.config.scoring === scoringLockedTo)
    : all;
  const noun = unitNoun(active.config);
  const { gamesToWin } = format;

  const change = (patch: Partial<MatchFormat>) =>
    updateFormat(patch).catch((error: unknown) => {
      console.warn('[format-sheet]', error);
      toast("Couldn't change the format");
    });
  const setGamesToWin = (n: number) =>
    void change({ gamesToWin: Math.min(MAX_GAMES_TO_WIN, Math.max(1, n)) });

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Match format"
      description={`Change it any time: the score is recomputed from the rallies.${
        options.length < all.length
          ? ' Formats that score differently are hidden once play has started.'
          : ''
      }`}
    >
      {options.length > 1 && (
        <View>
          <SectionLabel>Scoring</SectionLabel>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Scoring"
            className="flex-row flex-wrap gap-2"
          >
            {options.map((p) => {
              const isOn = p.id === format.preset;
              return (
                <Pressable
                  key={p.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isOn }}
                  onPress={() => void change({ preset: p.id as SportPresetId })}
                  style={{ flexGrow: 1, flexBasis: '45%' }}
                  className={cn(
                    'min-h-14 items-center justify-center rounded-xl border px-2 py-1.5 active:opacity-80',
                    isOn ? 'border-foreground bg-accent' : 'border-border'
                  )}
                >
                  <Text className="text-sm font-semibold">
                    {formatHeadline(p.config)}
                  </Text>
                  <Text className="text-center text-[11px] text-muted-foreground">
                    {formatDetail(p.config)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <View className="gap-3">
        <SectionLabel>Match length</SectionLabel>
        <OptionGroup
          label="Match length"
          direction="row"
          value={gamesToWin === 1 ? 'single' : 'best-of'}
          options={[
            { value: 'single', label: `Single ${noun}` },
            {
              value: 'best-of',
              label: `Best of ${gamesToWin >= 2 ? gamesToWin * 2 - 1 : 3}`,
            },
          ]}
          onChange={(v) =>
            setGamesToWin(v === 'single' ? 1 : Math.max(2, gamesToWin))
          }
        />
        {gamesToWin >= 2 && (
          <View className="flex-row items-center gap-3 px-1">
            <Stepper
              label="Fewer games"
              icon={Minus}
              isDisabled={gamesToWin <= 2}
              onPress={() => setGamesToWin(gamesToWin - 1)}
            />
            <View className="flex-1 items-center">
              <Text className="text-base font-semibold">
                Best of {gamesToWin * 2 - 1}
              </Text>
              <Text className="text-xs text-muted-foreground">
                first to {gamesToWin} {noun}s
              </Text>
            </View>
            <Stepper
              label="More games"
              icon={Plus}
              isDisabled={gamesToWin >= MAX_GAMES_TO_WIN}
              onPress={() => setGamesToWin(gamesToWin + 1)}
            />
          </View>
        )}
      </View>
      <FormButton label="Done" onPress={onClose} />
    </Sheet>
  );
}

function Stepper({
  label,
  icon,
  isDisabled,
  onPress,
}: {
  label: string;
  icon: typeof Plus;
  isDisabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      className={cn(
        'size-11 items-center justify-center rounded-xl border border-border active:opacity-80',
        isDisabled && 'opacity-40'
      )}
    >
      <Icon as={icon} size={18} />
    </Pressable>
  );
}
