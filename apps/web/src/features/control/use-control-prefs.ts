import type { StorageKey } from '@/lib/stored-value';
import { useLocalStorage } from '@/hooks/use-local-storage';

// Per-device screen preferences for /control. None of these sync: they change
// how this operator's screen looks, never other scorers'.

export type ControlLayout = 'stacked' | 'sideBySide';

const isLayout = (v: unknown): v is ControlLayout =>
  v === 'stacked' || v === 'sideBySide';
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
const isColorMap = (v: unknown): v is Record<string, string> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  Object.values(v).every((id) => typeof id === 'string');

export function useControlPrefs(matchId: string) {
  const key = (name: string): StorageKey => `sb:${name}:${matchId}`;
  const [layout, setLayout] = useLocalStorage<ControlLayout>(
    key('control-layout'),
    'stacked',
    isLayout
  );
  // Visual ends swap, kept across reloads so a refresh mid-match doesn't put
  // the teams back on the wrong ends.
  const [sidesSwapped, setSidesSwapped] = useLocalStorage(
    key('control-sides-swapped'),
    false,
    isBoolean
  );
  // The toss prompt shows once per device per match, skip or commit.
  const [tossSeen, setTossSeen] = useLocalStorage(
    key('toss-seen'),
    false,
    isBoolean
  );
  // Sport → court colour variant id; global, as the venue doesn't change.
  const [courtColors, setCourtColors] = useLocalStorage<Record<string, string>>(
    'sb:court-color',
    {},
    isColorMap
  );
  return {
    layout,
    setLayout,
    sidesSwapped,
    setSidesSwapped,
    tossSeen,
    setTossSeen,
    courtColors,
    setCourtColors,
  };
}

export type ControlPrefs = ReturnType<typeof useControlPrefs>;
