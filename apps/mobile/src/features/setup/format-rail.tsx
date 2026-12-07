import {
  getPreset,
  legalDoubles,
  PRESET_SHORT,
  presetCopy,
  presetsForSport,
  type SportPresetId,
  unitNoun,
} from '@sb/engine';
import { bestOfOptions, type FormatChoice, gamesToWinOf } from '@sb/sync';
import { View } from 'react-native';

import { OptionGroup, SectionLabel } from '@/components/option-group';
import { Text } from '@/components/ui/text';

/** The format beside the court: the sport's presets from the engine
 *  registry and the match length. A column beside a portrait court, rows
 *  beside a landscape one. */
export function FormatRail({
  format,
  setFormat,
  direction,
}: {
  format: FormatChoice;
  setFormat: (patch: Partial<FormatChoice>) => void;
  direction: 'column' | 'row';
}) {
  const { sport, preset, bestOf } = format;
  const presets = presetsForSport(sport);
  const unit = unitNoun(getPreset(preset).config);
  const gamesToWin = gamesToWinOf(bestOf);
  const isNumeric = presets.every((p) => /^\d+$/.test(PRESET_SHORT[p.id]));
  return (
    <View className="gap-5">
      {presets.length > 1 && (
        <View>
          <SectionLabel>{isNumeric ? 'Points' : 'Scoring'}</SectionLabel>
          <OptionGroup<SportPresetId>
            label={isNumeric ? 'Points' : 'Scoring'}
            direction={direction}
            value={preset}
            onChange={(next) => setFormat({ preset: next })}
            textClassName={isNumeric ? 'text-[17px]' : 'text-[13px]'}
            options={presets.map((p) => ({
              value: p.id,
              label: PRESET_SHORT[p.id],
              hint: presetCopy[p.id].label,
            }))}
          />
        </View>
      )}
      <View>
        <SectionLabel>Best of</SectionLabel>
        <OptionGroup<number>
          label="Best of"
          direction={direction}
          value={bestOf}
          onChange={(next) => setFormat({ bestOf: next })}
          textClassName="text-[17px]"
          options={bestOfOptions(bestOf).map((n) => ({
            value: n,
            label: String(n),
            hint: `Best of ${n}`,
          }))}
        />
        <Text className="mt-1.5 text-xs text-fg-subtle">
          {gamesToWin === 1 ? `One ${unit}` : `First to ${gamesToWin} ${unit}s`}
        </Text>
      </View>
      <View className="gap-3">
        <Text className="text-xs leading-relaxed text-muted-foreground">
          {presetCopy[preset].blurb}
        </Text>
        <Text className="text-xs leading-relaxed text-muted-foreground">
          {playersHint(sport)}
        </Text>
      </View>
    </View>
  );
}

const playersHint = (sport: string) => {
  if (!legalDoubles(sport, true)) return 'One player each. Tap a half to add.';
  if (legalDoubles(sport, false)) return 'Doubles only: two per side.';
  return 'One per side is singles. Two is doubles.';
};
