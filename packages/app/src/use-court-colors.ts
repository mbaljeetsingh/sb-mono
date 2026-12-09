import { prefKeys } from './pref-keys';
import { isStringMap } from './prefs';
import { usePref } from './use-pref';

/** Sport → court colour variant id (`sb:court-color`). Per device and never
 *  synced: it changes how this screen looks, not anyone else's. Live, so a
 *  change on the scorer shows on the viewer at once. */
export function useCourtColors() {
  const [colors, setColors] = usePref<Record<string, string>>(
    prefKeys.courtColor,
    {},
    isStringMap
  );
  return {
    colors,
    setColor: (sport: string, id: string) =>
      setColors((current) => ({ ...current, [sport]: id })),
  };
}
