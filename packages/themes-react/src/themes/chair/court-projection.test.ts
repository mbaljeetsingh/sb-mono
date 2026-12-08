import { describe, expect, it } from 'vite-plus/test';
import { project } from './court-projection';

const box = { x: 100, y: 50, w: 400, h: 200 };
const tilt = { angle: 48, perspective: 1600 };

describe('project', () => {
  it('leaves the centre where it is', () => {
    expect(project({ x: 200, y: 100 }, box, tilt)).toMatchObject({
      x: 300,
      y: 150,
      scale: 1,
    });
  });

  it('shrinks the far edge and enlarges the near one', () => {
    const far = project({ x: 0, y: 0 }, box, tilt);
    const near = project({ x: 0, y: 200 }, box, tilt);
    expect(far.scale).toBeLessThan(1);
    expect(near.scale).toBeGreaterThan(1);
    // The far edge is narrower on screen than the near one.
    expect(300 - far.x).toBeLessThan(300 - near.x);
    // Foreshortened: the court is less deep on screen than flat.
    expect(near.y - far.y).toBeLessThan(200);
  });
});
