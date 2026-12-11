import {
  type FormatChoice,
  formatForSport,
  LAST_FORMAT_KEY,
  toStoredFormat,
} from '@sb/sync';
import { legalDoubles } from '@sb/engine';
import { useFormContext } from 'react-hook-form';
import { writeStorage } from '@/hooks/use-local-storage';
import type { SportId } from '@sb/sync';
import type { NewMatchValues } from './new-match-form';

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

  /** A new sport brings its official format; singles or doubles stays as
   *  chosen, within the sport's rules (squash: singles, padel: doubles). */
  const setSport = (sport: SportId) => {
    const isDoubles = legalDoubles(sport, getValues('isDoubles'));
    if (!isDoubles) {
      setValue('players.a2', '');
      setValue('players.b2', '');
    }
    setFormat({ ...formatForSport(sport, false), isDoubles });
  };

  return { setFormat, setSport };
}
