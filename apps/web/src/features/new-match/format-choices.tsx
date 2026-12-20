import { bestOfOptions, gamesToWinOf, type SportId } from '@sb/sync';
import {
  getPreset,
  legalDoubles,
  presetsForSport,
  type SportPresetId,
  unitNoun,
  PRESET_SHORT,
  presetCopy,
} from '@sb/engine';
import { useId } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SectionLabel } from '@/features/match/section-label';
import { cn } from '@/lib/utils';

export type FormatPatch = { preset?: SportPresetId; bestOf?: number };

/** The sport's points are numbers (21, 15), not words ("Star point"): a
 *  narrow column fits them. */
export const hasNumericPresets = (sport: SportId) =>
  presetsForSport(sport).every((p) => /^\d+$/.test(PRESET_SHORT[p.id]));

/**
 * Singles or doubles (where the sport has both), the sport's points (its
 * presets from the engine registry) and the match length: setup's format, a
 * club's Add result and a match's Format sheet.
 */
export function FormatChoices({
  sport,
  isDoubles,
  preset,
  bestOf,
  orientation,
  presetOptions,
  bestOfChoices,
  hasBestOf = true,
  onDoubles,
  onChange,
}: {
  sport: SportId;
  isDoubles: boolean;
  preset: SportPresetId;
  bestOf: number;
  orientation: 'vertical' | 'horizontal';
  /** The presets on offer; the sport's every one by default. */
  presetOptions?: readonly { id: SportPresetId }[];
  /** The match lengths on offer; 1, 3, 5 and 7 (and the current) by default. */
  bestOfChoices?: readonly number[];
  /** Off where every game is its own result (a club's Add result). */
  hasBestOf?: boolean;
  /** Absent once the match exists: singles or doubles is fixed then. */
  onDoubles?: (isDoubles: boolean) => void;
  onChange: (patch: FormatPatch) => void;
}) {
  const id = useId();
  const presets = presetOptions ?? presetsForSport(sport);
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
  const hasBoth =
    !!onDoubles && legalDoubles(sport, true) && !legalDoubles(sport, false);

  return (
    <>
      {hasBoth && (
        <section>
          <SectionLabel id={`${id}-players`}>Players</SectionLabel>
          <ToggleGroup
            aria-labelledby={`${id}-players`}
            variant="outline"
            orientation={orientation}
            deselectable={false}
            spacing={0}
            value={[isDoubles ? 'doubles' : 'singles']}
            onValueChange={(v: string[]) =>
              v[0] && onDoubles?.(v[0] === 'doubles')
            }
            className="w-full"
          >
            <ToggleGroupItem value="singles" className={item}>
              Singles
            </ToggleGroupItem>
            <ToggleGroupItem value="doubles" className={item}>
              Doubles
            </ToggleGroupItem>
          </ToggleGroup>
        </section>
      )}
      {presets.length > 1 && (
        <section>
          <SectionLabel id={`${id}-scoring`}>
            {isNumeric ? 'Points' : 'Scoring'}
          </SectionLabel>
          <ToggleGroup
            aria-labelledby={`${id}-scoring`}
            variant="outline"
            orientation={orientation}
            deselectable={false}
            spacing={isGrid ? 1 : 0}
            value={[preset]}
            onValueChange={(v: string[]) =>
              v[0] && onChange({ preset: v[0] as SportPresetId })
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

      {hasBestOf && (
        <section>
          <SectionLabel id={`${id}-bestof`}>Best of</SectionLabel>
          <ToggleGroup
            aria-labelledby={`${id}-bestof`}
            variant="outline"
            orientation={orientation}
            deselectable={false}
            spacing={0}
            value={[String(bestOf)]}
            onValueChange={(v: string[]) =>
              v[0] && onChange({ bestOf: Number(v[0]) })
            }
            className="w-full"
          >
            {(bestOfChoices ?? bestOfOptions(bestOf)).map((n) => (
              <ToggleGroupItem key={n} value={String(n)} className={item}>
                {n}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="mt-1.5 text-xs text-fg-subtle">
            {gamesToWin === 1
              ? `One ${unit}`
              : `First to ${gamesToWin} ${unit}s`}
          </p>
        </section>
      )}
    </>
  );
}
