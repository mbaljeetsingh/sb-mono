import { useCourtColors } from '@/lib/court-color';
import { isBoolean, usePref } from '@/lib/prefs';

// Per-device screen preferences for the scorer, the web's keys in MMKV. None
// of them sync: they change how this operator's screen looks.

export function useControlPrefs(matchId: string) {
  // A view-only device's own turn of the court, on top of the logged ends
  // (sides.swap), kept across relaunches.
  const [sidesSwapped, setSidesSwapped] = usePref(
    `sb:control-sides-swapped:${matchId}`,
    false,
    isBoolean
  );
  // The toss prompt shows once per device per match, skip or commit.
  const [tossSeen, setTossSeen] = usePref(
    `sb:toss-seen:${matchId}`,
    false,
    isBoolean
  );
  const { colors: courtColors, setColor: setCourtColor } = useCourtColors();
  return {
    sidesSwapped,
    setSidesSwapped,
    tossSeen,
    setTossSeen,
    courtColors,
    setCourtColor,
  };
}

export type ControlPrefs = ReturnType<typeof useControlPrefs>;
