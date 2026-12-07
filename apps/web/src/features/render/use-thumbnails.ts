import { type SyntheticEvent, useEffect, useState } from 'react';
import type { ClipCard } from './clip-cards';

// Keyed by position too, so re-anchoring (which moves every auto clip)
// invalidates the frame without a reset.
const thumbKey = (card: ClipCard) => `${card.id}@${Math.round(card.startMs)}`;
const WIDTH = 320;

const seekTo = (video: HTMLVideoElement, sec: number) =>
  new Promise<boolean>((resolve) => {
    const done = (ok: boolean) => () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
      resolve(ok);
    };
    const onSeeked = done(true);
    const onError = done(false);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('error', onError);
    video.currentTime = sec;
  });

/**
 * A real frame per clip, grabbed from a second, hidden video element so the
 * operator's playhead never jumps. One capture per effect run: each result
 * changes the pending set, which schedules the next.
 */
export function useThumbnails(cards: readonly ClipCard[]) {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  // '' marks a failed capture so it isn't retried forever.
  const next = cards.find((c) => thumbs[thumbKey(c)] === undefined);

  useEffect(() => {
    if (!video || !next) return;
    let cancelled = false;
    const key = thumbKey(next);
    // The rally's payoff sits just before the clip's post-roll.
    const atSec = Math.max(next.startMs, next.endMs - 4_000) / 1000;
    void seekTo(video, atSec).then((ok) => {
      if (cancelled) return;
      let url = '';
      const ctx = document.createElement('canvas').getContext('2d');
      if (ok && ctx && video.videoWidth) {
        ctx.canvas.width = WIDTH;
        ctx.canvas.height = Math.round(
          (WIDTH * video.videoHeight) / video.videoWidth
        );
        ctx.drawImage(video, 0, 0, ctx.canvas.width, ctx.canvas.height);
        url = ctx.canvas.toDataURL('image/jpeg', 0.7);
      }
      setThumbs((current) => ({ ...current, [key]: url }));
    });
    return () => {
      cancelled = true;
    };
  }, [video, next]);

  return {
    // Seeking before metadata loads never fires 'seeked'.
    videoProps: {
      onLoadedMetadata: (e: SyntheticEvent<HTMLVideoElement>) =>
        setVideo(e.currentTarget),
    },
    thumbnailOf: (card: ClipCard) => thumbs[thumbKey(card)] || null,
  };
}
