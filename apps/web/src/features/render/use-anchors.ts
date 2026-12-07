import { useCallback } from 'react';
import { readStorage, useLocalStorage } from '@/hooks/use-local-storage';
import {
  type AnchorMap,
  isStoredAnchors,
  type StoredAnchors,
} from '@/lib/render-sync';
import type { Anchor } from '@/lib/snapshot-plan';

const EMPTY: AnchorMap = {};
const NONE: StoredAnchors = {};

const anchorsKey = (matchId: string) => `sb:render-anchors:${matchId}` as const;

export const hasSavedAnchors = (matchId: string, fileKey: string): boolean =>
  Object.keys(
    readStorage(anchorsKey(matchId), NONE, isStoredAnchors)[fileKey] ?? EMPTY
  ).length > 0;

/** Per-game sync anchors for one recording, saved per device so a revisit
 *  doesn't mean frame-hunting every game again. */
export function useAnchors(matchId: string, fileKey: string) {
  const [stored, setStored] = useLocalStorage(
    anchorsKey(matchId),
    NONE,
    isStoredAnchors
  );
  const anchors = stored[fileKey] ?? EMPTY;

  const setAnchor = useCallback(
    (game: number, anchor: Anchor | null) =>
      setStored((current) => {
        const next = { ...current[fileKey] };
        if (anchor) next[game] = anchor;
        else delete next[game];
        return { ...current, [fileKey]: next };
      }),
    [fileKey, setStored]
  );

  return { anchors, setAnchor };
}
