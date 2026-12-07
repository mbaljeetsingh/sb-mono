import { useFormContext } from 'react-hook-form';
import { writeStorage } from '@/hooks/use-local-storage';
import {
  type FormatChoice,
  formatForSport,
  LAST_FORMAT_KEY,
  toStoredFormat,
} from '@/lib/new-match-format';
import type { SportId } from '@/lib/sports';
import type { NewMatchValues } from './new-match-form';
import { doublesFor } from './setup-slots';

export type SetFormat = (patch: Partial<FormatChoice>) => void;

/** Format changes, sticky per browser (`sb:last-format`): a club scorer
 *  runs a bracket in one format. */
export function useSetFormat() {
  const { getValues, setValue } = useFormContext<NewMatchValues>();

  const setFormat: SetFormat = (patch) => {
    for (const [key, value] of Object.entries(patch)) {
      setValue(key as keyof FormatChoice, value as never, {
        shouldValidate: true,
      });
    }
    writeStorage(LAST_FORMAT_KEY, toStoredFormat(getValues()));
  };

  /** A new sport brings its official format; the names on court still
   *  decide singles or doubles, within the sport's rules. */
  const setSport = (sport: SportId) => {
    const players = getValues('players');
    setFormat({
      ...formatForSport(sport, false),
      isDoubles: doublesFor(sport, players),
    });
  };

  return { setFormat, setSport };
}
