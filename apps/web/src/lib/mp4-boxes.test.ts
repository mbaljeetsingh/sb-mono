import { describe, expect, it } from 'vite-plus/test';
import { type Box, boxesIn, findBox, wholeFile } from './mp4-boxes';

const text = (value: string) => new TextEncoder().encode(value);
const numbers = (...values: number[]) => {
  const view = new DataView(new ArrayBuffer(values.length * 4));
  values.forEach((value, i) => view.setUint32(i * 4, value));
  return new Uint8Array(view.buffer);
};
const concat = (...parts: Uint8Array[]) =>
  new Uint8Array(parts.flatMap((part) => [...part]));

/** With the size it says, whatever it holds. */
const boxSaying = (size: number, type: string, ...parts: Uint8Array[]) =>
  concat(numbers(size), text(type), ...parts);
const box = (type: string, ...parts: Uint8Array[]) =>
  boxSaying(8 + concat(...parts).length, type, ...parts);
/** Its size in 64 bits, which one of over 4 GB needs. */
const bigBox = (size: number, type: string, ...parts: Uint8Array[]) =>
  boxSaying(1, type, numbers(Math.floor(size / 2 ** 32), size), ...parts);

const fileOf = (...parts: Uint8Array[]) => new File([concat(...parts)], 'a');

/** Bigger than the memory there is: nothing but zeros between its parts. */
const sparseFile = (size: number, parts: Map<number, Uint8Array>) => {
  const slice = (from: number, to: number) => {
    const out = new Uint8Array(to - from);
    for (const [at, bytes] of parts) {
      bytes.forEach((byte, i) => {
        if (at + i >= from && at + i < to) out[at + i - from] = byte;
      });
    }
    return new Blob([out]);
  };
  return { size, slice } as File;
};

const list = async (file: File) => {
  const boxes: Box[] = [];
  for await (const found of boxesIn(file, wholeFile(file))) boxes.push(found);
  return boxes;
};

describe('boxesIn', () => {
  it('finds the boxes side by side', async () => {
    const file = fileOf(box('ftyp', numbers(7)), box('free'), box('moov'));
    expect(await list(file)).toEqual([
      { type: 'ftyp', start: 0, body: 8, end: 12 },
      { type: 'free', start: 12, body: 20, end: 20 },
      { type: 'moov', start: 20, body: 28, end: 28 },
    ]);
  });

  it('reads a size of 64 bits', async () => {
    const file = fileOf(bigBox(20, 'mdat', numbers(7)), box('moov'));
    expect(await list(file)).toEqual([
      { type: 'mdat', start: 0, body: 16, end: 20 },
      { type: 'moov', start: 20, body: 28, end: 28 },
    ]);
  });

  it('gets past a recording of over 4 GB', async () => {
    const size = 5 * 2 ** 30 + 3;
    const file = sparseFile(
      size + 8,
      new Map([
        [0, bigBox(size, 'mdat')],
        [size, box('moov')],
      ])
    );
    expect(await list(file)).toEqual([
      { type: 'mdat', start: 0, body: 16, end: size },
      { type: 'moov', start: size, body: size + 8, end: size + 8 },
    ]);
  });

  it('takes a size of 0 for the rest of the file', async () => {
    const file = fileOf(box('ftyp'), boxSaying(0, 'mdat', numbers(1, 2, 3)));
    expect(await list(file)).toEqual([
      { type: 'ftyp', start: 0, body: 8, end: 8 },
      { type: 'mdat', start: 8, body: 16, end: 28 },
    ]);
  });

  it.each([
    ['smaller than its own header', boxSaying(4, 'mdat')],
    ['smaller than its own long header', bigBox(12, 'mdat', numbers(7))],
    ['cut off', numbers(16)],
    ['cut off in its long size', boxSaying(1, 'mdat', numbers(0))],
  ])('stops at a box that is %s', async (_, broken) => {
    const types = (await list(fileOf(box('ftyp'), broken))).map((b) => b.type);
    expect(types).toEqual(['ftyp']);
  });
});

describe('findBox', () => {
  const file = fileOf(
    box('ftyp', numbers(7)),
    box('moov', box('mvhd', numbers(1)), box('trak', box('tkhd'))),
    box('moov')
  );

  it('finds the first one at a path', async () => {
    expect(await findBox(file, wholeFile(file), 'moov')).toMatchObject({
      start: 12,
    });
    const found = await findBox(file, wholeFile(file), 'moov', 'trak', 'tkhd');
    expect(found).toEqual({ type: 'tkhd', start: 40, body: 48, end: 48 });
  });

  it('finds nothing where it isn’t', async () => {
    expect(await findBox(file, wholeFile(file), 'tkhd')).toBeNull();
    expect(await findBox(file, wholeFile(file), 'moov', 'mdia')).toBeNull();
  });
});
