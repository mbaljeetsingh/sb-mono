import {
  addRecentNames,
  isNameList,
  normalizeNames,
  removeName,
} from '@sb/sync';

import { isBoolean, usePref } from './prefs';

// Names typed on this device, most recent first (`sb:recent-players`): the
// name picker's suggestions. Device-local by design: names of third parties
// stay off the server. The list logic is @sb/sync's, shared with the web.

export function useRecentPlayers() {
  const [stored, setStored] = usePref<string[]>(
    'sb:recent-players',
    [],
    isNameList
  );
  const [isHintDismissed, setHintDismissed] = usePref(
    'sb:recent-players-hint',
    false,
    isBoolean
  );
  const names = normalizeNames(stored);
  return {
    names,
    isHintDismissed,
    remember: (incoming: string[]) =>
      setStored(addRecentNames(names, incoming)),
    /** Returns the list before, for Undo. */
    remove: (name: string) => {
      setStored(removeName(names, name));
      setHintDismissed(true);
      return names;
    },
    restore: (snapshot: string[]) => setStored(snapshot),
  };
}

export type RecentPlayers = ReturnType<typeof useRecentPlayers>;
