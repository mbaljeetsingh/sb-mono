import { legalDoubles, presetCopy } from '@sb/engine';
import { useFormContext, useWatch } from 'react-hook-form';
import { FormatChoices } from './format-choices';
import type { NewMatchValues } from './new-match-form';
import type { SetFormat } from './use-set-format';

/**
 * The format beside the court: the sport's presets from the engine registry
 * and the match length. Vertical in the portrait rail, rows in the landscape
 * column.
 */
export function FormatRail({
  orientation,
  setFormat,
  setDoubles,
}: {
  orientation: 'vertical' | 'horizontal';
  setFormat: SetFormat;
  setDoubles: (isDoubles: boolean) => void;
}) {
  const { control } = useFormContext<NewMatchValues>();
  const [sport, isDoubles, preset, bestOf] = useWatch({
    control,
    name: ['sport', 'isDoubles', 'preset', 'bestOf'],
  });

  return (
    <div className="space-y-5">
      <FormatChoices
        sport={sport}
        isDoubles={isDoubles}
        preset={preset}
        bestOf={bestOf}
        orientation={orientation}
        onDoubles={setDoubles}
        onChange={setFormat}
      />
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
  return 'Tap a box on the court to add a player.';
};
