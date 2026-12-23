import { isBoolean, prefKeys } from '@sb/app';
import { useCallback, useState } from 'react';
import { readStorage, writeStorage } from '@/hooks/use-local-storage';
import { OVERLAY_SIZES, type OverlaySize } from './score-overlay';

type PlayerSettings = {
  score: boolean;
  scoreSize: OverlaySize;
  tracking: boolean;
  sound: boolean;
  skipBreaks: boolean;
};

const DEFAULTS: PlayerSettings = {
  score: true,
  scoreSize: 'm',
  tracking: false,
  sound: true,
  skipBreaks: false,
};

const isStored = (value: unknown): value is Partial<PlayerSettings> => {
  if (typeof value !== 'object' || value === null) return false;
  const { scoreSize, ...switches } = { ...DEFAULTS, ...value };
  return (
    [
      switches.score,
      switches.tracking,
      switches.sound,
      switches.skipBreaks,
    ].every(isBoolean) && Object.hasOwn(OVERLAY_SIZES, scoreSize)
  );
};

const read = (): PlayerSettings => ({
  ...DEFAULTS,
  ...readStorage(prefKeys.videoPlayer, {}, isStored),
});

/** The player's switches, as last left on this device. Read when a video
 *  opens: a player open in another tab keeps its own. */
export function usePlayerSettings() {
  const [settings, setSettings] = useState(read);
  const change = useCallback((part: Partial<PlayerSettings>) => {
    setSettings((current) => ({ ...current, ...part }));
    // Over what is stored by now, which another tab may have changed.
    writeStorage(prefKeys.videoPlayer, { ...read(), ...part });
  }, []);
  return [settings, change] as const;
}
