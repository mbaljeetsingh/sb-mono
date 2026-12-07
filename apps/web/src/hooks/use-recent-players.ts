import { useCallback, useMemo } from 'react';
import { useLocalStorage } from '@/hooks/use-local-storage';
import {
  addRecentNames,
  isNameList,
  normalizeNames,
  removeName,
} from '@/lib/recent-players';

// Names typed on this device, most recent first: the suggestion chips on
// /new. Device-local by design (names of third parties stay off the server).

export type RecentPlayersSnapshot = {
  names: string[];
  isHintDismissed: boolean;
};

const isBoolean = (value: unknown): value is boolean =>
  typeof value === 'boolean';

export function useRecentPlayers() {
  const [stored, setStored] = useLocalStorage<string[]>(
    'sb:recent-players',
    [],
    isNameList
  );
  // The long-press gesture is invisible until learned; a caption explains it
  // until the first removal.
  const [isHintDismissed, setHintDismissed] = useLocalStorage<boolean>(
    'sb:recent-players-hint',
    false,
    isBoolean
  );
  const names = useMemo(() => normalizeNames(stored), [stored]);

  /** Put a match's names at the front. Pass them through `namesInPlay`. */
  const remember = useCallback(
    (incoming: string[]) =>
      setStored((current) => addRecentNames(normalizeNames(current), incoming)),
    [setStored]
  );

  /** Drop a name; the snapshot (hint flag included) makes Undo exact. */
  const remove = (name: string): RecentPlayersSnapshot => {
    const snapshot = { names, isHintDismissed };
    setStored(removeName(names, name));
    setHintDismissed(true);
    return snapshot;
  };

  const restore = (snapshot: RecentPlayersSnapshot) => {
    setStored(normalizeNames(snapshot.names));
    setHintDismissed(snapshot.isHintDismissed);
  };

  return { names, isHintDismissed, remember, remove, restore };
}
