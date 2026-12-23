import { describe, expect, it } from 'vite-plus/test';
import {
  describeShown,
  isFileItself,
  isSameShown,
  nameEnding,
  type Shown,
} from './as-shown';

const ALL: Shown = { withScore: true, flights: [], withSound: true };
const NONE: Shown = { withScore: false, flights: null, withSound: false };

describe('saving a video as shown', () => {
  it('says what is in it and what is not', () => {
    expect(describeShown(ALL, true)).toBe('score, tracking, sound');
    expect(describeShown(NONE, true)).toBe('no score, no tracking, no sound');
  });

  it('leaves tracking out where there is none to switch on', () => {
    expect(describeShown({ ...ALL, flights: null }, false)).toBe(
      'score, sound'
    );
  });

  it('is the file itself only with nothing added or left out', () => {
    const bare: Shown = { withScore: false, flights: null, withSound: true };
    expect(isFileItself(bare)).toBe(true);
    expect(isFileItself({ ...bare, withSound: false })).toBe(false);
    expect(isFileItself({ ...bare, flights: [] })).toBe(false);
    expect(isFileItself({ ...bare, withScore: true })).toBe(false);
  });

  it('is another video once any switch is', () => {
    expect(isSameShown(ALL, { ...ALL })).toBe(true);
    expect(isSameShown(ALL, { ...ALL, withScore: false })).toBe(false);
    expect(isSameShown(ALL, { ...ALL, flights: null })).toBe(false);
    expect(isSameShown(ALL, { ...ALL, withSound: false })).toBe(false);
  });

  it('names the file by what is drawn on it', () => {
    expect(nameEnding(ALL)).toBe('-score-tracking');
    expect(nameEnding(NONE)).toBe('');
  });
});
