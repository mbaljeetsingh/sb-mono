import { describe, expect, it } from 'vite-plus/test';
import {
  getPreset,
  legalDoubles,
  PRESET_SHORT,
  presetCopy,
  sportPresets,
} from './index';

describe('legalDoubles', () => {
  it('forces padel to doubles and squash to singles', () => {
    expect(legalDoubles('padel', false)).toBe(true);
    expect(legalDoubles('squash', true)).toBe(false);
  });

  it('keeps the wish where both are played', () => {
    expect(legalDoubles('badminton', true)).toBe(true);
    expect(legalDoubles('tennis', false)).toBe(false);
  });
});

describe('breakSeconds', () => {
  it('follows each sport’s rules', () => {
    expect(getPreset('badminton-21').breakSeconds).toBe(120);
    expect(getPreset('table-tennis').breakSeconds).toBe(60);
    expect(getPreset('squash-par11').breakSeconds).toBe(90);
    expect(getPreset('padel-golden').breakSeconds).toBe(90);
  });

  it('is the same for every preset of a sport', () => {
    const bySport = new Map<string, number>();
    for (const p of Object.values(sportPresets)) {
      const seen = bySport.get(p.sport) ?? p.breakSeconds;
      expect(p.breakSeconds).toBe(seen);
      bySport.set(p.sport, seen);
    }
  });
});

describe('preset copy', () => {
  it('names every preset', () => {
    for (const id of Object.keys(
      sportPresets
    ) as (keyof typeof sportPresets)[]) {
      expect(PRESET_SHORT[id]).toBeTruthy();
      expect(presetCopy[id].label).toBeTruthy();
    }
  });
});
