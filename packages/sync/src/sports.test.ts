import { describe, expect, it } from 'vite-plus/test';
import {
  presetDisplayName,
  sportIdFromPreset,
  sportLabel,
  SPORTS,
  toSportId,
} from './sports';

describe('sports', () => {
  it('names every sport, and anything else as a match', () => {
    expect(SPORTS.map((s) => s.id)).toEqual([
      'badminton',
      'table-tennis',
      'tennis',
      'pickleball',
      'padel',
      'squash',
    ]);
    expect(sportLabel('table-tennis')).toBe('Table tennis');
    expect(sportLabel('curling')).toBe('Match');
  });

  it('maps presets and sport strings to a sport, badminton when unknown', () => {
    expect(sportIdFromPreset('padel-official')).toBe('padel');
    expect(sportIdFromPreset('gone')).toBe('badminton');
    expect(sportIdFromPreset(null)).toBe('badminton');
    expect(toSportId('squash')).toBe('squash');
    expect(toSportId('curling')).toBe('badminton');
  });

  it("shows the registry's preset name", () => {
    expect(presetDisplayName('badminton-21')).not.toBe('badminton-21');
    expect(presetDisplayName(null)).toBe('');
  });
});
