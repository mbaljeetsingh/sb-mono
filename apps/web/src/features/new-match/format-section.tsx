import {
  getPreset,
  presetsForSport,
  type SportPresetId,
  unitNoun,
} from '@sb/engine';
import { useFormContext, useWatch } from 'react-hook-form';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { writeStorage } from '@/hooks/use-local-storage';
import { SectionLabel } from '@/features/match/section-label';
import {
  bestOfOptions,
  type FormatChoice,
  formatForSport,
  gamesToWinOf,
  LAST_FORMAT_KEY,
  legalDoubles,
  toStoredFormat,
} from '@/lib/new-match-format';
import { presetCopy } from '@/lib/sports';
import { cn } from '@/lib/utils';
import type { NewMatchValues } from './new-match-form';
import { SportPicker } from './sport-picker';

/** Sport → scoring → players and length: each choice constrains the next. */
export function FormatSection() {
  const { control, getValues, setValue } = useFormContext<NewMatchValues>();
  const [sport, preset, isDoubles, bestOf] = useWatch({
    control,
    name: ['sport', 'preset', 'isDoubles', 'bestOf'],
  });
  const presets = presetsForSport(sport);
  const unit = unitNoun(getPreset(preset).config);
  const gamesToWin = gamesToWinOf(bestOf);
  const hasTypeChoice =
    legalDoubles(sport, true) !== legalDoubles(sport, false);

  // Sticky per browser: a club scorer runs a bracket in one format.
  const setFormat = (patch: Partial<FormatChoice>) => {
    for (const [key, value] of Object.entries(patch)) {
      setValue(key as keyof FormatChoice, value as never, {
        shouldValidate: true,
      });
    }
    writeStorage(LAST_FORMAT_KEY, toStoredFormat(getValues()));
  };

  return (
    <div className="space-y-7">
      <section>
        <SectionLabel>Sport</SectionLabel>
        <SportPicker
          value={sport}
          onChange={(next) =>
            setFormat(formatForSport(next, getValues('isDoubles')))
          }
        />
      </section>

      <section>
        <SectionLabel id="scoring-label">Scoring</SectionLabel>
        {presets.length > 1 && (
          <ToggleGroup
            aria-labelledby="scoring-label"
            variant="outline"
            deselectable={false}
            spacing={presets.length > 2 ? 2 : 0}
            value={[preset]}
            onValueChange={(v: string[]) =>
              v[0] && setFormat({ preset: v[0] as SportPresetId })
            }
            className={cn('w-full', presets.length > 2 && 'grid grid-cols-2')}
          >
            {presets.map((p) => (
              <ToggleGroupItem
                key={p.id}
                value={p.id}
                className="h-10 flex-1 text-sm font-semibold"
              >
                {presetCopy[p.id].label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          {presetCopy[preset].blurb}
        </p>
      </section>

      <section className="flex flex-wrap gap-x-4 gap-y-5">
        <div className="min-w-36 flex-1">
          <SectionLabel id="players-label">Players</SectionLabel>
          {hasTypeChoice ? (
            <ToggleGroup
              aria-labelledby="players-label"
              variant="outline"
              deselectable={false}
              spacing={0}
              value={[isDoubles ? 'doubles' : 'singles']}
              onValueChange={(v: string[]) =>
                v[0] && setFormat({ isDoubles: v[0] === 'doubles' })
              }
              className="w-full"
            >
              <ToggleGroupItem value="singles" className="h-10 flex-1">
                Singles
              </ToggleGroupItem>
              <ToggleGroupItem value="doubles" className="h-10 flex-1">
                Doubles
              </ToggleGroupItem>
            </ToggleGroup>
          ) : (
            <p className="flex h-10 items-center text-sm text-muted-foreground">
              {isDoubles
                ? 'Doubles — the only format for padel'
                : 'Singles only'}
            </p>
          )}
        </div>

        <div className="shrink-0">
          <SectionLabel id="bestof-label">Best of</SectionLabel>
          <ToggleGroup
            aria-labelledby="bestof-label"
            variant="outline"
            deselectable={false}
            spacing={0}
            value={[String(bestOf)]}
            onValueChange={(v: string[]) =>
              v[0] && setFormat({ bestOf: Number(v[0]) })
            }
          >
            {bestOfOptions(bestOf).map((n) => (
              <ToggleGroupItem
                key={n}
                value={String(n)}
                className="h-10 min-w-11 tabular-nums"
              >
                {n}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="mt-1.5 text-[11px] text-fg-subtle">
            {gamesToWin === 1
              ? `One ${unit}`
              : `First to ${gamesToWin} ${unit}s`}
          </p>
        </div>
      </section>
    </div>
  );
}
