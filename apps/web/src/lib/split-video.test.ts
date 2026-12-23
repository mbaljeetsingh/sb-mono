import { describe, expect, it } from 'vite-plus/test';
import { splitVideo } from './split-video';

const text = (value: string) => new TextEncoder().encode(value);
const numbers = (...values: number[]) => {
  const view = new DataView(new ArrayBuffer(values.length * 4));
  values.forEach((value, i) => view.setUint32(i * 4, value));
  return new Uint8Array(view.buffer);
};
const box = (type: string, ...parts: Uint8Array[]): Uint8Array => {
  const size = parts.reduce((sum, part) => sum + part.length, 8);
  const out = new Uint8Array(size);
  out.set(numbers(size));
  out.set(text(type), 4);
  let at = 8;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};

const PICTURES = 100;

/** `full` are the numbers of its full pictures, from 1; null is all of them. */
const pictureTrack = (full: number[] | null) =>
  box(
    'trak',
    box('tkhd', numbers(0)),
    box(
      'mdia',
      box('hdlr', numbers(0, 0), text('vide')),
      box(
        'minf',
        box(
          'stbl',
          ...(full ? [box('stss', numbers(0, full.length, ...full))] : []),
          box('stsz', numbers(0, 0, PICTURES))
        )
      )
    )
  );
const soundTrack = box(
  'trak',
  box('mdia', box('hdlr', numbers(0, 0), text('soun')))
);

const video = (...tracks: Uint8Array[]) =>
  new File(
    [
      box('ftyp', numbers(0)),
      box('mdat', new Uint8Array(10_000)),
      box('moov', box('mvhd', numbers(0)), ...tracks),
    ].map((part) => new Uint8Array(part)),
    'match.mp4',
    { type: 'video/mp4' }
  );
/** About 100 bytes a picture: this is every 30 of them. */
const FAR = 3_000;

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
const namesOf = async (blob: Blob) =>
  new TextDecoder('latin1').decode(await bytesOf(blob)).match(/trak|free/g);

describe('splitVideo', () => {
  it('leaves a video with many full pictures whole', async () => {
    const file = video(pictureTrack([1, 11, 21]), soundTrack);
    expect(await splitVideo(file, FAR)).toBeNull();
  });

  it('leaves a video with only full pictures whole', async () => {
    expect(await splitVideo(video(pictureTrack(null), soundTrack), FAR)).toBe(
      null
    );
  });

  it('leaves a video without sound whole', async () => {
    expect(await splitVideo(video(pictureTrack([1, 81])), FAR)).toBeNull();
  });

  it('hides the sound from one part and the picture from the other', async () => {
    const file = video(pictureTrack([1, 81]), soundTrack, soundTrack);
    const split = await splitVideo(file, FAR);
    expect(await namesOf(split!.picture)).toEqual(['trak', 'free', 'free']);
    expect(await namesOf(split!.sound)).toEqual(['free', 'trak', 'trak']);
    expect(split!.picture.type).toBe('video/mp4');
  });

  it('changes nothing else, so every offset in the file still holds', async () => {
    const file = video(pictureTrack([1, 81]), soundTrack);
    const expected = await bytesOf(file);
    const name = new TextDecoder('latin1').decode(expected).lastIndexOf('trak');
    expected.set(text('free'), name);
    const { picture } = (await splitVideo(file, FAR))!;
    expect(await bytesOf(picture)).toEqual(expected);
  });

  it('splits a video with one full picture for all of it', async () => {
    const file = video(soundTrack, pictureTrack([1]));
    expect(await splitVideo(file, FAR)).not.toBeNull();
  });

  it('leaves what is no video alone', async () => {
    expect(await splitVideo(new File(['not a video'], 'a.mp4'))).toBeNull();
  });
});
