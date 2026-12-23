import { type RefObject, useEffect, useRef } from 'react';
import type { Flight } from './ball-path';
import { drawTrail } from './ball-trail';

type BallLayerProps = {
  videoRef: RefObject<HTMLVideoElement | null>;
  flights: readonly Flight[];
  /** The picture's size on the page. */
  width: number;
  height: number;
};

/** The ball's path over the playing video, drawn with each of its pictures:
 *  the page's own clock is too coarse, and the path would lag behind. */
export function BallLayer({
  videoRef,
  flights,
  width,
  height,
}: BallLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!video || !canvas || !context) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const draw = (sec: number) => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      drawTrail(context, flights, sec * 1000, 2.5 * ratio);
    };
    draw(video.currentTime);
    let next = 0;
    const onPicture: VideoFrameRequestCallback = (_now, { mediaTime }) => {
      draw(mediaTime);
      next = video.requestVideoFrameCallback(onPicture);
    };
    next = video.requestVideoFrameCallback(onPicture);
    return () => video.cancelVideoFrameCallback(next);
  }, [videoRef, flights, width, height]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}
