import { prefKeys } from './pref-keys';
import { isBoolean } from './prefs';
import { useCourtColors } from './use-court-colors';
import { usePref } from './use-pref';

// Per-device screen preferences for the scorer. None of them sync: they
// change how this operator's screen looks, never other scorers'.

export function useControlPrefs(matchId: string) {
  // A view-only device's own turn of the court, on top of the logged ends
  // (sides.swap), kept across reloads.
  const [sidesSwapped, setSidesSwapped] = usePref(
    prefKeys.sidesSwapped(matchId),
    false,
    isBoolean
  );
  const { colors: courtColors, setColor: setCourtColor } = useCourtColors();
  return { sidesSwapped, setSidesSwapped, courtColors, setCourtColor };
}

export type ControlPrefs = ReturnType<typeof useControlPrefs>;
