import { describe, expect, test } from 'vite-plus/test';
import { backgroundOf, movingSpots, type Pixels } from './moving-spots';

const size = { width: 160, height: 96 };

type Box = { x: number; y: number; width: number; height: number };
/** A grey hall with white boxes in it. */
const picture = (...boxes: Box[]): Pixels => {
  const pixels = new Uint8Array(size.width * size.height * 4).fill(100);
  for (const { x, y, width, height } of boxes) {
    for (let row = y; row < y + height; row++) {
      const start = (row * size.width + x) * 4;
      pixels.fill(230, start, start + width * 4);
    }
  }
  return pixels;
};
const shuttleAt = (x: number, y: number): Box => ({
  x,
  y,
  width: 4,
  height: 4,
});

describe('movingSpots', () => {
  const hall = picture();

  test('where a small thing is now, not where it was', () => {
    const spots = movingSpots(
      picture(shuttleAt(82, 42)),
      picture(shuttleAt(26, 18)),
      hall,
      size
    );
    expect(spots).toEqual([{ x: 84, y: 44 }]);
  });

  test('nothing for a player, or for something that lies still', () => {
    const player = { x: 90, y: 10, width: 24, height: 80 };
    const still = shuttleAt(26, 82);
    const spots = movingSpots(
      picture(player, still),
      picture({ ...player, x: 40 }, still),
      hall,
      size
    );
    expect(spots).toEqual([]);
  });

  test('null when the camera moved', () => {
    const lines = [0, 40, 80, 120].map((x) => ({
      x,
      y: 0,
      width: 16,
      height: 96,
    }));
    const moved = lines.map((line) => ({ ...line, x: line.x + 16 }));
    expect(
      movingSpots(picture(...moved), picture(...lines), picture(...lines), size)
    ).toBeNull();
  });

  test('what stands out most comes first', () => {
    const spots = movingSpots(
      picture(shuttleAt(10, 10), { x: 80, y: 40, width: 8, height: 8 }),
      hall,
      hall,
      size
    );
    expect(spots).toHaveLength(2);
    expect(spots?.[0]).toEqual({ x: 84, y: 44 });
  });
});

describe('backgroundOf', () => {
  test('what is there most of the time', () => {
    const lamp = { x: 40, y: 0, width: 16, height: 8 };
    const pictures = [10, 50, 90].map((x) => picture(lamp, shuttleAt(x, 40)));
    expect(backgroundOf(pictures)).toEqual(picture(lamp));
  });
});
