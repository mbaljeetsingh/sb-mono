import { useCallback } from 'react';
import { useLocalStorage } from '@/hooks/use-local-storage';
import type { PlayedGame } from '@/lib/played-points';
import { keepRallyShots } from '@/lib/rally-shots';
import {
  type Anchor,
  type AnchorMap,
  isStoredAnchors,
  type StoredAnchors,
} from '@/lib/video-sync';

const EMPTY: AnchorMap = {};
const NONE: StoredAnchors = {};

const anchorsKey = (matchId: string) => `sb:render-anchors:${matchId}` as const;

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
    ({ index, points }: PlayedGame, anchor: Anchor | null) => {
      const last = anchors[index];
      // Moved, the shots counted there may be other points'.
      if (last && JSON.stringify(last) !== JSON.stringify(anchor)) {
        keepRallyShots(matchId, points);
      }
      setStored((current) => ({
        ...current,
        [fileKey]: { ...current[fileKey], [index]: anchor },
      }));
    },
    [matchId, fileKey, anchors, setStored]
  );

  return { anchors, setAnchor };
}
