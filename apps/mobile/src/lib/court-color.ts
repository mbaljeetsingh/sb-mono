import { isStringMap, usePref } from './prefs';

/** `sb:court-color`: sport → mat variant id. Per device and never synced:
 *  it changes how this scorer's screen looks, not anyone else's. */
export function useCourtColors() {
  const [colors, setColors] = usePref<Record<string, string>>(
    'sb:court-color',
    {},
    isStringMap
  );
  return {
    colors,
    setColor: (sport: string, id: string) =>
      setColors({ ...colors, [sport]: id }),
  };
}
