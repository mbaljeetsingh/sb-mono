import { type RefObject, useEffect, useRef } from 'react';
import { drawTracking, type Tracked } from './draw-tracking';

type BallLayerProps = {
  videoRef: RefObject<HTMLVideoElement | null>;
  tracked: Tracked;
  /** The picture's size on the page. */
  width: number;
  height: number;
};

/** The ball's path and the shots over the playing video, drawn with each of its
 *  pictures: the page's own clock is too coarse, and they would lag behind. */
export function BallLayer({
  videoRef,
  tracked,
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
      drawTracking(context, tracked, sec * 1000, 560 * ratio);
    };
    draw(video.currentTime);
    let next = 0;
    const onPicture: VideoFrameRequestCallback = (_now, { mediaTime }) => {
      draw(mediaTime);
      next = video.requestVideoFrameCallback(onPicture);
    };
    next = video.requestVideoFrameCallback(onPicture);
    return () => video.cancelVideoFrameCallback(next);
  }, [videoRef, tracked, width, height]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}
