import { useCallback } from 'react';
import { readStorage, useLocalStorage } from '@/hooks/use-local-storage';
import {
  type Anchor,
  type AnchorMap,
  isStoredAnchors,
  type StoredAnchors,
} from '@/lib/video-sync';

const EMPTY: AnchorMap = {};
const NONE: StoredAnchors = {};

const anchorsKey = (matchId: string) => `sb:render-anchors:${matchId}` as const;

/** The files the match was lined up with on this device, by fingerprint, the
 *  last one last. */
export const linedUpFiles = (matchId: string): string[] =>
  Object.entries(readStorage(anchorsKey(matchId), NONE, isStoredAnchors))
    .filter(([, anchors]) => Object.values(anchors).some(Boolean))
    .map(([fingerprint]) => fingerprint);

// Saved per device so a revisit doesn't mean frame-hunting every game again.
export function useAnchors(matchId: string, fileKey: string) {
  const [stored, setStored] = useLocalStorage(
    anchorsKey(matchId),
    NONE,
    isStoredAnchors
  );
  const anchors = stored[fileKey] ?? EMPTY;

  /** Null: that game isn't in this video. */
  const setAnchor = useCallback(
    (game: number, anchor: Anchor | null) =>
      setStored((current) => ({
        ...current,
        [fileKey]: { ...current[fileKey], [game]: anchor },
      })),
    [fileKey, setStored]
  );

  return { anchors, setAnchor };
}
