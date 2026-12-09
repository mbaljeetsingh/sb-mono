import {
  addRecentNames,
  isNameList,
  normalizeNames,
  removeName,
} from '@sb/sync';
import { useCallback, useMemo } from 'react';
import { prefKeys } from './pref-keys';
import { usePref } from './use-pref';

// Names typed on this device, most recent first: the name picker's
// suggestions. Device-local by design: names of third parties stay off the
// server.

export function useRecentPlayers() {
  const [stored, setStored] = usePref<string[]>(
    prefKeys.recentPlayers,
    [],
    isNameList
  );
  const names = useMemo(() => normalizeNames(stored), [stored]);

  /** Put a match's names at the front. Pass them through `enteredNames`. */
  const remember = useCallback(
    (incoming: string[]) =>
      setStored((current) => addRecentNames(normalizeNames(current), incoming)),
    [setStored]
  );

  /** Drop a name; returns the list before, for Undo. */
  const remove = (name: string): string[] => {
    setStored((current) => removeName(normalizeNames(current), name));
    return names;
  };

  const restore = (snapshot: string[]) => setStored(normalizeNames(snapshot));

  return { names, remember, remove, restore };
}

export type RecentPlayers = ReturnType<typeof useRecentPlayers>;
