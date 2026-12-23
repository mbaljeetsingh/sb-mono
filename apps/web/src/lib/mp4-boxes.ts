// The boxes an MP4 or QuickTime file is made of, read a few dozen bytes at a
// time via File.slice: a recording can be gigabytes, and what's in its boxes
// is skipped by arithmetic, never read.

/** Give up after this many side by side: a sane file has well under 16. */
const MAX_BOXES = 64;

export const readView = async (
  file: File,
  offset: number,
  length: number
): Promise<DataView | null> => {
  if (offset + length > file.size) return null;
  const buf = await file.slice(offset, offset + length).arrayBuffer();
  if (buf.byteLength < length) return null;
  return new DataView(buf);
};

export const readText = async (
  file: File,
  offset: number,
  length: number
): Promise<string | null> => {
  const view = await readView(file, offset, length);
  return view && new TextDecoder('latin1').decode(view);
};

/** Offsets in the file. */
export type Box = {
  type: string;
  start: number;
  /** Where its content starts. */
  body: number;
  end: number;
};

const readBox = async (file: File, start: number): Promise<Box | null> => {
  const head = await readView(file, start, 8);
  const type = await readText(file, start + 4, 4);
  if (!head || !type) return null;
  let size: number = head.getUint32(0);
  let headerLen = 8;
  if (size === 1) {
    // 64-bit largesize follows the type.
    const large = await readView(file, start + 8, 8);
    if (!large) return null;
    size = Number(large.getBigUint64(0));
    headerLen = 16;
  } else if (size === 0) {
    // Box extends to end of file.
    size = file.size - start;
  }
  if (size < headerLen) return null;
  return { type, start, body: start + headerLen, end: start + size };
};

type Span = { body: number; end: number };

export const wholeFile = (file: File): Span => ({ body: 0, end: file.size });

/** The boxes directly inside another, or in the whole file. */
export async function* boxesIn(
  file: File,
  { body, end }: Span
): AsyncGenerator<Box> {
  let at = body;
  for (let i = 0; i < MAX_BOXES && at < end; i++) {
    const box = await readBox(file, at);
    if (!box) return;
    yield box;
    at = box.end;
  }
}

/** The first box at a path inside another, or in the whole file. */
export const findBox = async (
  file: File,
  inside: Span,
  ...[type, ...rest]: string[]
): Promise<Box | null> => {
  for await (const box of boxesIn(file, inside)) {
    if (box.type !== type) continue;
    return rest.length > 0 ? findBox(file, box, ...rest) : box;
  }
  return null;
};
