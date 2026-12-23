// Splits a video that Chrome can't play whole into its picture and its sound.
//
// To show a moment, a player starts from the last full picture before it.
// Chrome meanwhile reads on for the sound, and past about 160 MB it gives up:
// it shows an earlier moment and takes the video for over. Cameras put a full
// picture every second or two, so theirs never get there. A video made in a
// browser on a Mac can have one every four minutes. Apart, both can be played
// from anywhere.

import {
  type Box,
  boxesIn,
  findBox,
  readText,
  readView,
  wholeFile,
} from './mp4-boxes';

/** From one full picture to the next: well short of where Chrome gives up. */
const FAR_BYTES = 100_000_000;

const areFullPicturesFar = async (
  file: File,
  track: Box,
  farBytes: number
): Promise<boolean> => {
  const table = await findBox(file, track, 'mdia', 'minf', 'stbl');
  // Without this one, every picture is a full one.
  const full = table && (await findBox(file, table, 'stss'));
  const sizes = table && (await findBox(file, table, 'stsz'));
  if (!full || !sizes) return false;
  const count = (await readView(file, full.body + 4, 4))?.getUint32(0) ?? 0;
  const total = (await readView(file, sizes.body + 8, 4))?.getUint32(0) ?? 0;
  if (count === 0 || total === 0) return false;
  // How far apart the first two are is how far apart they all are.
  const second =
    count > 1 ? (await readView(file, full.body + 12, 4))?.getUint32(0) : null;
  return (((second ?? total + 1) - 1) / total) * file.size > farBytes;
};

/** The same bytes, but for the tracks' names in the header: a player skips
 *  what's `free`. */
const withoutTracks = (file: File, tracks: readonly Box[]): Blob => {
  const parts: BlobPart[] = [];
  let from = 0;
  for (const { start } of tracks) {
    parts.push(file.slice(from, start + 4), 'free');
    from = start + 8;
  }
  return new Blob([...parts, file.slice(from)], { type: file.type });
};

export type SplitVideo = { picture: Blob; sound: Blob };

/** Null for a video that plays well whole: anything from a camera. */
export const splitVideo = async (
  file: File,
  farBytes = FAR_BYTES
): Promise<SplitVideo | null> => {
  const header = await findBox(file, wholeFile(file), 'moov');
  if (!header) return null;
  const pictures: Box[] = [];
  const sounds: Box[] = [];
  let isFar = false;
  for await (const track of boxesIn(file, header)) {
    if (track.type !== 'trak') continue;
    const handler = await findBox(file, track, 'mdia', 'hdlr');
    const kind = handler && (await readText(file, handler.body + 8, 4));
    if (kind === 'soun') sounds.push(track);
    if (kind === 'vide') {
      pictures.push(track);
      isFar ||= await areFullPicturesFar(file, track, farBytes);
    }
  }
  if (!isFar || sounds.length === 0) return null;
  return {
    picture: withoutTracks(file, sounds),
    sound: withoutTracks(file, pictures),
  };
};
