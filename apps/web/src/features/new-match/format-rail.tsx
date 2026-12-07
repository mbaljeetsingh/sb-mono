import {
  getPreset,
  presetsForSport,
  type SportPresetId,
  unitNoun,
} from '@sb/engine';
import { useFormContext, useWatch } from 'react-hook-form';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SectionLabel } from '@/features/match/section-label';
import {
  bestOfOptions,
  gamesToWinOf,
  legalDoubles,
} from '@/lib/new-match-format';
import { presetCopy } from '@/lib/sports';
import { cn } from '@/lib/utils';
import type { NewMatchValues } from './new-match-form';
import { PRESET_SHORT } from './preset-labels';
import type { SetFormat } from './use-set-format';

/**
 * The format beside the court: the sport's presets from the engine registry
 * and the match length. Vertical in the portrait rail, rows in the landscape
 * column.
 */
export function FormatRail({
  orientation,
  setFormat,
}: {
  orientation: 'vertical' | 'horizontal';
  setFormat: SetFormat;
}) {
  const { control } = useFormContext<NewMatchValues>();
  const [sport, preset, bestOf] = useWatch({
    control,
    name: ['sport', 'preset', 'bestOf'],
  });
  const presets = presetsForSport(sport);
  const unit = unitNoun(getPreset(preset).config);
  const gamesToWin = gamesToWinOf(bestOf);
  const isNumeric = presets.every((p) => /^\d+$/.test(PRESET_SHORT[p.id]));
  const isVertical = orientation === 'vertical';
  const isGrid = !isVertical && presets.length > 2;
  const item = cn(
    'h-11 font-semibold tabular-nums',
    // flex-1 would set a zero basis down a column and squash the item.
    isVertical ? 'px-1' : 'flex-1'
  );
  const presetText = isNumeric ? 'text-[15px]' : 'text-[13px]';

  return (
    <div className="space-y-5">
      {presets.length > 1 && (
        <section>
          <SectionLabel id="scoring-label">
            {isNumeric ? 'Points' : 'Scoring'}
          </SectionLabel>
          <ToggleGroup
            aria-labelledby="scoring-label"
            variant="outline"
            orientation={orientation}
            deselectable={false}
            spacing={isGrid ? 1 : 0}
            value={[preset]}
            onValueChange={(v: string[]) =>
              v[0] && setFormat({ preset: v[0] as SportPresetId })
            }
            className={cn('w-full', isGrid && 'grid grid-cols-2')}
          >
            {presets.map((p) => (
              <ToggleGroupItem
                key={p.id}
                value={p.id}
                title={presetCopy[p.id].label}
                className={cn(item, presetText)}
              >
                {PRESET_SHORT[p.id]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </section>
      )}

      <section>
        <SectionLabel id="bestof-label">Best of</SectionLabel>
        <ToggleGroup
          aria-labelledby="bestof-label"
          variant="outline"
          orientation={orientation}
          deselectable={false}
          spacing={0}
          value={[String(bestOf)]}
          onValueChange={(v: string[]) =>
            v[0] && setFormat({ bestOf: Number(v[0]) })
          }
          className="w-full"
        >
          {bestOfOptions(bestOf).map((n) => (
            <ToggleGroupItem key={n} value={String(n)} className={item}>
              {n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="mt-1.5 text-xs text-fg-subtle">
          {gamesToWin === 1 ? `One ${unit}` : `First to ${gamesToWin} ${unit}s`}
        </p>
      </section>

      <div className="space-y-3 text-xs leading-relaxed text-muted-foreground">
        <p>{presetCopy[preset].blurb}</p>
        <p>{playersHint(sport)}</p>
      </div>
    </div>
  );
}

const playersHint = (sport: NewMatchValues['sport']) => {
  if (!legalDoubles(sport, true)) return 'One player each. Tap a half to add.';
  if (legalDoubles(sport, false)) return 'Doubles only: two per side.';
  return 'One per side is singles. Two is doubles.';
};
