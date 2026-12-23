import { AudioSample } from 'mediabunny';
import { expect, it } from 'vite-plus/test';
import { keepSound } from './keep-parts';

const RATE = 1_000;

/** A second of sound that says when it's from, in thousandths. */
const second = (nth: number) =>
  new AudioSample({
    data: Float32Array.from({ length: RATE }, (_, i) => nth + i / RATE),
    format: 'f32',
    numberOfChannels: 1,
    sampleRate: RATE,
    timestamp: nth,
  });

it('cuts the sound to the parts and leaves no gap between them', () => {
  // The samples' time starts at the first part, 2 s into the video.
  const keep = keepSound(
    [
      { startMs: 2_000, endMs: 3_250 },
      { startMs: 4_500, endMs: 6_000 },
    ],
    2_000
  );
  const heard = [0, 1, 2, 3].flatMap((nth) =>
    keep(second(nth)).map((sample) => {
      const sound = new Float32Array(sample.numberOfFrames);
      sample.copyTo(sound, { planeIndex: 0, format: 'f32' });
      return {
        at: sample.timestamp,
        until: sample.timestamp + sample.duration,
        from: Number(sound[0]!.toFixed(3)),
      };
    })
  );
  expect(heard).toEqual([
    { at: 0, until: 1, from: 0 },
    { at: 1, until: 1.25, from: 1 },
    { at: 1.25, until: 1.75, from: 2.5 },
    { at: 1.75, until: 2.75, from: 3 },
  ]);
});
