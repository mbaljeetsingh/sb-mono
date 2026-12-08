import { describe, expect, it } from 'vite-plus/test';
import { getPreset } from '../registry';
import { matchDescription, standingLine } from './match-description';

describe('matchDescription', () => {
  it('names the sport, the pairing and the length', () => {
    const badminton = getPreset('badminton-21').config;
    expect(matchDescription('Badminton', true, badminton)).toBe(
      'Badminton doubles, best of 3 games.'
    );
    expect(
      matchDescription('Badminton', false, { ...badminton, gamesToWin: 1 })
    ).toBe('Badminton singles, one game.');
    expect(
      matchDescription('Tennis', false, getPreset('tennis-official').config)
    ).toMatch(/^Tennis singles, best of \d sets\.$/);
  });
});

describe('standingLine', () => {
  it('reads the live game, and nothing before the first point', () => {
    const { config, reducer } = getPreset('badminton-21');
    const events = [
      { type: 'match.start', serverSide: 'A', serverCourt: 'right' },
      { type: 'point', side: 'A' },
      { type: 'point', side: 'B' },
      { type: 'point', side: 'A' },
    ].map((e, i) => ({ ...e, id: `e${i}`, ts: i })) as Parameters<
      typeof reducer
    >[0];
    expect(standingLine(reducer(events, config), config)).toBe(
      'Game 1 at 2–1.'
    );
    expect(standingLine(reducer(events.slice(0, 1), config), config)).toBe('');
  });
});
