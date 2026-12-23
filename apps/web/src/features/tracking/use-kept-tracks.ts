import { createIdbStore } from '@sb/sync/idb';
import { useCallback, useEffect, useState } from 'react';
import type { Track } from './ball-tracker.worker';
import { isOverlapping } from './play-stretches';

const store = createIdbStore('sb-ball-tracks');
// The number goes up when the model, how it's used or what is kept changes:
// videos are then tracked again.
const storeKey = (fileKey: string) => `sb:ball-track:2:${fileKey}`;

/** What was found in a video, kept on this device so that it's found once.
 *  No key keeps nothing. */
export function useKeptTracks(fileKey: string | null) {
  /** Null until what was kept is read. */
  const [tracks, setTracks] = useState<Track[] | null>(null);

  useEffect(() => {
    if (fileKey === null) return;
    let isGone = false;
    const read = async () => {
      let kept: Track[] | undefined;
      try {
        kept = await store.get<Track[]>(storeKey(fileKey));
      } catch (error: unknown) {
        console.warn('[tracking] read', error);
      }
      if (!isGone) setTracks(kept ?? []);
    };
    void read();
    return () => {
      isGone = true;
    };
  }, [fileKey]);

  // As it grows: the page can be closed any time.
  useEffect(() => {
    if (fileKey === null || !tracks?.length) return;
    store
      .set(storeKey(fileKey), tracks)
      .catch((error: unknown) => console.warn('[tracking] keep', error));
  }, [fileKey, tracks]);

  const add = useCallback((track: Track) => {
    // Lined up otherwise since, the video is cut into other parts.
    setTracks((before) => [
      ...(before ?? []).filter(
        ({ stretch }) => !isOverlapping(stretch, track.stretch)
      ),
      track,
    ]);
  }, []);
  const forget = () => {
    setTracks([]);
    if (fileKey === null) return;
    store
      .del(storeKey(fileKey))
      .catch((error: unknown) => console.warn('[tracking] forget', error));
  };

  return { tracks, add, forget };
}
