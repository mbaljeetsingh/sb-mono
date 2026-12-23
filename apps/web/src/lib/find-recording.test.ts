import { describe, expect, it, vi } from 'vite-plus/test';
import { findRecording } from './find-recording';
import { savedNameStart } from './video-sync';

const ID = '01KYXTPQ35AJX29A1KNMTW5HN7';
const MINUTE = 60_000;
const startMs = Date.parse('2026-08-01T10:00:00Z');
const endMs = startMs + 10 * MINUTE;
const LATER = endMs + 24 * 60 * MINUTE;

/** With nothing in it to say when it was filmed, it goes by its date: when
 *  filming ended. */
const video = (name: string, filmedUntilMs: number, size = name.length) =>
  new File([new Uint8Array(size)], name, { lastModified: filmedUntilMs });

const find = async (files: File[], linedUp: string[] = []) => {
  const found = await findRecording(files, { id: ID, startMs, endMs, linedUp });
  return found && [found.file.name, found.foundBy];
};

describe('findRecording', () => {
  it('goes by the match’s id in the name first, whatever the date', async () => {
    const files = [video('a.mp4', endMs), video(`final ${ID}.mp4`, LATER)];
    expect(await find(files, ['a.mp4|5'])).toEqual([`final ${ID}.mp4`, 'name']);
  });

  it('takes no clip saved of the video for it', async () => {
    const recording = video(`final ${ID}.mp4`, LATER);
    const start = savedNameStart(ID, recording);
    const clip = video(`${start}-clip-3m20s-score.mp4`, LATER);
    expect(await find([clip, recording])).toEqual([recording.name, 'name']);
  });

  it('takes the one lined up of two that would do', async () => {
    const filmed = [video('a.mp4', endMs), video('b.mp4', endMs, 200)];
    expect(await find(filmed)).toEqual(['a.mp4', 'time']);
    expect(await find(filmed, ['b.mp4|200'])).toEqual(['b.mp4', 'time']);
    const named = [
      video(`${ID}.mp4`, LATER),
      video(`${ID} final.mp4`, LATER, 200),
    ];
    expect(await find(named, [`${ID} final.mp4|200`])).toEqual([
      `${ID} final.mp4`,
      'name',
    ]);
  });

  it('leaves the others unread once one is named', async () => {
    const other = video('a.mp4', endMs, 64);
    const read = vi.spyOn(other, 'slice');
    await find([other, video(`${ID}.mp4`, LATER)]);
    expect(read).not.toHaveBeenCalled();
    await find([other]);
    expect(read).toHaveBeenCalled();
  });

  it('takes the one filmed then over one lined up by mistake', async () => {
    const files = [video('wrong.mp4', LATER), video('right.mp4', endMs)];
    expect(await find(files, ['wrong.mp4|9'])).toEqual(['right.mp4', 'time']);
  });

  it('takes the one lined up last when no time fits, renamed or not', async () => {
    const files = [
      video('wrong.mp4', LATER, 100),
      video('renamed.mp4', LATER, 200),
      video('other.mp4', LATER, 300),
    ];
    const linedUp = ['wrong.mp4|100', 'IMG_2.mp4|200'];
    expect(await find(files, linedUp)).toEqual(['renamed.mp4', 'line-up']);
  });

  it('takes a line-up over some of the match, not over most of it', async () => {
    const copy = video('copy.mp4', LATER, 100);
    const some = video('some.mp4', startMs + MINUTE);
    const most = video('most.mp4', startMs + 8 * MINUTE);
    expect(await find([some, copy])).toEqual(['some.mp4', 'time']);
    expect(await find([some, copy], ['copy.mp4|100'])).toEqual([
      'copy.mp4',
      'line-up',
    ]);
    expect(await find([copy, most], ['copy.mp4|100'])).toEqual([
      'most.mp4',
      'time',
    ]);
  });

  it('says so when nothing tells which', async () => {
    const files = [video('a.mp4', LATER), video('b.mp4', LATER)];
    expect(await find(files)).toEqual(['a.mp4', null]);
    expect(await find([])).toBeNull();
  });
});
