import { describe, expect, it } from 'vite-plus/test';
import {
  describeShown,
  isFileItself,
  isSameShown,
  nameEnding,
  type Shown,
} from './as-shown';

const tracked = { flights: [], rallies: [] };
const scores = [{ videoTimeSec: 0, replayTimeMs: 100 }];
const ALL: Shown = { scores, tracked, withSound: true, parts: null };
const NONE: Shown = {
  scores: null,
  tracked: null,
  withSound: false,
  parts: null,
};
const parts = [{ startMs: 0, endMs: 9_000 }];

describe('saving a video as shown', () => {
  it('says what is in it and what is not', () => {
    expect(describeShown(ALL, true)).toBe('score, tracking, sound');
    expect(describeShown(NONE, true)).toBe('no score, no tracking, no sound');
  });

  it('says when the breaks are left out', () => {
    expect(describeShown({ ...ALL, parts }, true)).toBe(
      'score, tracking, sound, no breaks'
    );
  });

  it('leaves tracking out where there is none to switch on', () => {
    expect(describeShown({ ...ALL, tracked: null }, false)).toBe(
      'score, sound'
    );
  });

  it('is the file itself only with nothing added or left out', () => {
    const bare: Shown = { ...NONE, withSound: true };
    expect(isFileItself(bare)).toBe(true);
    expect(isFileItself({ ...bare, withSound: false })).toBe(false);
    expect(isFileItself({ ...bare, tracked })).toBe(false);
    expect(isFileItself({ ...bare, scores })).toBe(false);
    expect(isFileItself({ ...bare, parts })).toBe(false);
  });

  it('is another video once any switch is', () => {
    expect(isSameShown(ALL, { ...ALL })).toBe(true);
    expect(isSameShown(ALL, { ...ALL, scores: null })).toBe(false);
    expect(isSameShown(ALL, { ...ALL, tracked: null })).toBe(false);
    expect(isSameShown(ALL, { ...ALL, withSound: false })).toBe(false);
    expect(isSameShown(ALL, { ...ALL, parts })).toBe(false);
    expect(
      isSameShown({ ...ALL, parts }, { ...ALL, parts: [{ ...parts[0]! }] })
    ).toBe(true);
  });

  it('names the file by what is drawn on it', () => {
    expect(nameEnding(ALL)).toBe('-score-tracking');
    expect(nameEnding(NONE)).toBe('');
  });
});
