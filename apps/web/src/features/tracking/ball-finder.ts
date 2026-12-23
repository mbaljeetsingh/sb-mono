// The tracking model, run on this device's graphics chip (WebGPU). It gets the
// still background and the last four pictures, and says for every pixel how
// much it looks like the ball in the last one.

import type { TrackingFiles } from '@/data/tracking-files';
import { type Corner, type Found, WINDOW } from './follow-ball';
import type { Pixels, PictureSize } from './moving-spots';

/** The background and four pictures, each in blue, green and red, and a blank
 *  one: 15 trips a WebGPU bug. */
const PLANES = 16;
/** What the model must say at least for a sighting. */
const MIN_CONFIDENCE = 0.3;
const MAX_FOUND = 5;
/** Two windows can show the same ball: closer than this, in pixels, it's one. */
const SAME_WITHIN = 12;

// The part of ONNX Runtime's API used here: it's downloaded with the model, not
// installed, so that the app doesn't ship its 28 MB.
type Tensor = { getData: () => Promise<Float32Array>; dispose: () => void };
type Runtime = {
  env: {
    wasm: { wasmPaths?: { mjs: string; wasm: string } };
    logLevel?: string;
  };
  Tensor: new (
    type: 'float32',
    data: Float32Array,
    dims: readonly number[]
  ) => Tensor;
  InferenceSession: {
    create: (
      model: Uint8Array,
      options: unknown
    ) => Promise<{
      run: (feeds: { x: Tensor }) => Promise<Record<string, Tensor>>;
    }>;
  };
};

/** The places in one window's answer, surest first: each is a patch of high
 *  values, and its middle is where the ball is. */
const placesIn = (heat: Float32Array, { left, top }: Corner): Found[] => {
  const { width } = WINDOW;
  const found: Found[] = [];
  while (found.length < MAX_FOUND) {
    let best = 0;
    for (let i = 1; i < heat.length; i++) if (heat[i]! > heat[best]!) best = i;
    const confidence = heat[best]!;
    if (confidence <= MIN_CONFIDENCE) break;
    let total = 0;
    let x = 0;
    let y = 0;
    const patch = [best];
    // Grows while it's gone through, by the neighbours of what's in it.
    for (const at of patch) {
      const value = heat[at] ?? 0;
      if (value <= MIN_CONFIDENCE) continue;
      heat[at] = 0;
      const column = at % width;
      total += value;
      x += value * column;
      y += (value * (at - column)) / width;
      if (column > 0) patch.push(at - 1);
      if (column < width - 1) patch.push(at + 1);
      patch.push(at - width, at + width);
    }
    found.push({ x: left + x / total, y: top + y / total, confidence });
  }
  return found;
};

/** Where the ball may be in these windows of the last of four pictures. */
export type BallFinder = (
  windows: readonly Corner[],
  background: Pixels,
  /** The newest last. */
  pictures: readonly Pixels[],
  size: PictureSize
) => Promise<Found[]>;

/** Runs in the tracker's worker: the addresses made here go when it does. */
export async function createBallFinder({
  model,
  runtime: runtimeFile,
  loader,
  wasm,
}: TrackingFiles): Promise<BallFinder> {
  const runtime = (await import(
    /* @vite-ignore */ URL.createObjectURL(runtimeFile)
  )) as Runtime;
  runtime.env.wasm.wasmPaths = {
    mjs: URL.createObjectURL(loader),
    wasm: URL.createObjectURL(wasm),
  };
  runtime.env.logLevel = 'error';
  const session = await runtime.InferenceSession.create(
    new Uint8Array(await model.arrayBuffer()),
    // NCHW gives the same answers more slowly, in Safari six times. Check the
    // places if the model changes: one with 9 planes got them wrong in NHWC.
    { executionProviders: [{ name: 'webgpu', preferredLayout: 'NHWC' }] }
  );

  return async (windows, background, pictures, size) => {
    const { width, height } = WINDOW;
    const area = width * height;
    const input = new Float32Array(windows.length * PLANES * area);
    windows.forEach(({ left, top }, index) => {
      [background, ...pictures].forEach((pixels, nth) => {
        let to = (index * PLANES + nth * 3) * area;
        for (let y = top; y < top + height; y++) {
          let from = (y * size.width + left) * 4;
          for (let x = 0; x < width; x++, from += 4, to++) {
            input[to] = pixels[from + 2]! / 255;
            input[to + area] = pixels[from + 1]! / 255;
            input[to + 2 * area] = pixels[from]! / 255;
          }
        }
      });
    });
    const x = new runtime.Tensor('float32', input, [
      windows.length,
      PLANES,
      height,
      width,
    ]);
    const { y } = await session.run({ x });
    if (!y) throw new Error('The tracking model gave no answer.');
    const heat = await y.getData();
    y.dispose();
    return windows
      .flatMap((window, index) =>
        placesIn(heat.subarray(index * area, (index + 1) * area), window)
      )
      .sort((a, b) => b.confidence - a.confidence)
      .filter(
        (place, i, all) =>
          !all
            .slice(0, i)
            .some(
              ({ x: otherX, y: otherY }) =>
                Math.hypot(place.x - otherX, place.y - otherY) < SAME_WITHIN
            )
      );
  };
}
