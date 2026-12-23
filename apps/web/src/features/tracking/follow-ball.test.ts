import { describe, expect, test } from 'vite-plus/test';
import { type Corner, createFollower, WINDOW, windowsOn } from './follow-ball';
import type { Place } from './moving-spots';

const size = { width: 768, height: 432 };

/** Plays frames with a ball where `ballAt` says, and a model that knows it. */
const follow = async (
  frames: number,
  ballAt: (frame: number) => Place | null,
  others: Place[] = []
) => {
  const next = createFollower(size);
  const seenIn = new Set<number>();
  const looks: number[] = [];
  for (let frame = 0; frame < frames; frame++) {
    let windowCount = 0;
    const look = async (windows: Corner[], ago: number) => {
      windowCount += windows.length;
      const ball = ballAt(frame - ago);
      const isShown =
        ball !== null &&
        windows.some(
          ({ left, top }) =>
            ball.x >= left &&
            ball.x < left + WINDOW.width &&
            ball.y >= top &&
            ball.y < top + WINDOW.height
        );
      return isShown ? [{ ...ball, confidence: 0.7 }] : [];
    };
    const ball = ballAt(frame);
    const found = await next({
      look,
      moving: () => (ball ? [...others, ball] : others),
    });
    for (const { ago } of found) seenIn.add(frame - ago);
    looks.push(windowCount);
  }
  return { seenIn: [...seenIn].sort((a, b) => a - b), looks };
};

const smash = (frame: number): Place => ({
  x: 60 + frame * 22,
  y: 40 + frame * 9,
});
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('createFollower', () => {
  test('finds what moved, then follows it with one look a frame', async () => {
    const { seenIn, looks } = await follow(30, smash, [{ x: 700, y: 400 }]);
    expect(seenIn).toEqual(range(0, 29));
    expect(looks[0]).toBe(2);
    expect(looks.slice(1)).toEqual(Array(29).fill(1));
  });

  test('looks back once it is found, to where it came from', async () => {
    // Searched for in frames 0, 6 and 12: it's in the air from frame 8.
    const { seenIn } = await follow(20, (frame) =>
      frame < 8 ? null : smash(frame)
    );
    expect(seenIn).toEqual(range(8, 19));
  });

  test('searches only now and then while there is nothing', async () => {
    const { seenIn, looks } = await follow(13, () => null, [{ x: 90, y: 90 }]);
    expect(seenIn).toEqual([]);
    expect(looks.flatMap((count, frame) => (count ? [frame] : []))).toEqual([
      0, 6, 12,
    ]);
  });
});

describe('windowsOn', () => {
  test('one window for places close together, inside the picture', () => {
    expect(
      windowsOn(
        [
          { x: 5, y: 5 },
          { x: 40, y: 30 },
          { x: 400, y: 200 },
        ],
        size
      )
    ).toEqual([
      { left: 0, top: 0 },
      { left: 336, top: 152 },
    ]);
  });
});
