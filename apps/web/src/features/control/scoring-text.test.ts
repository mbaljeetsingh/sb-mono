import { getPreset, type SideId, type SportPresetId } from '@sb/engine';
import type { MatchEvent } from '@sb/sync';
import { describe, expect, it } from 'vitest';
import {
  breakLabel,
  boundaryTitle,
  earlyEndUndo,
  scoringCall,
  serveSentence,
  standing,
  undoSummary,
  undoTarget,
} from './scoring-text';

const team = (side: SideId) => (side === 'A' ? 'Arjun / Ravi' : 'Dev / Sam');
const player = (side: SideId, slot: 1 | 2) =>
  ({ A1: 'Arjun', A2: 'Ravi', B1: 'Dev', B2: 'Sam' })[`${side}${slot}`]!;

function match(preset: SportPresetId, winners: string, isDoubles = true) {
  const { config, reducer } = getPreset(preset);
  const events = [
    { type: 'match.start', serverSide: 'A', serverCourt: 'right', isDoubles },
    ...[...winners].map((w) =>
      w === '|' ? { type: 'game.end' } : { type: 'point', side: w }
    ),
  ].map((e, i) => ({ ...e, id: `e${i}`, ts: i * 1000 })) as MatchEvent[];
  const reduce = reducer as Parameters<typeof undoSummary>[1];
  return {
    events,
    config,
    reduce,
    state: reduce([...events] as never, config),
  };
}

describe('undoSummary', () => {
  it('names the point and the score it made, winner first', () => {
    const m = match('badminton-21', 'AABBA');
    expect(undoSummary(m.events, m.reduce, m.config, team)).toBe(
      'Point to Arjun / Ravi, 3–2'
    );
  });

  it('is null before the first rally', () => {
    const m = match('badminton-21', '');
    expect(undoSummary(m.events, m.reduce, m.config, team)).toBeNull();
  });

  it('describes undoing the start of the next game', () => {
    const m = match('badminton-21', `${'A'.repeat(21)}|`);
    expect(undoSummary(m.events, m.reduce, m.config, team)).toBe(
      'Start of game 2'
    );
  });

  it('reads tennis points, and a won game as a game', () => {
    const m = match('tennis-official', 'AAB', false);
    expect(undoSummary(m.events, m.reduce, m.config, team)).toBe(
      'Point to Dev / Sam, 15–30'
    );
    const won = match('tennis-official', 'AAAA', false);
    expect(undoSummary(won.events, won.reduce, won.config, team)).toBe(
      'Game to Arjun / Ravi, 1–0'
    );
  });
});

describe('earlyEndUndo', () => {
  const ended = (end: Record<string, unknown>) => {
    const m = match('badminton-21', 'AAB');
    const events = [
      ...m.events,
      { ...end, id: 'end', ts: 99_000 },
    ] as MatchEvent[];
    return { ...m, events, state: m.reduce([...events] as never, m.config) };
  };

  it('takes back the retirement, not the rally before it', () => {
    const m = ended({ type: 'retirement', retiring: 'B' });
    expect(earlyEndUndo(m.events, m.state, m.reduce, m.config, 'A')).toEqual({
      label: 'Undo retirement',
      summary: 'Retirement, back to 2–1',
      backTo: '2–1',
    });
  });

  it('is null for a match won on the court', () => {
    const m = match('badminton-21', 'A'.repeat(42), false);
    expect(m.state.matchOver).toBe(true);
    expect(earlyEndUndo(m.events, m.state, m.reduce, m.config, 'A')).toBeNull();
  });
});

describe('undoTarget', () => {
  it('is the score before the last rally', () => {
    const m = match('badminton-21', 'AAB');
    expect(undoTarget(m.events, m.reduce, m.config, 'B')).toBe('0–2');
  });
});

describe('scoringCall', () => {
  it('calls the server first', () => {
    expect(
      scoringCall(
        match('badminton-21', 'AAB').state,
        match('badminton-21', '').config,
        team
      )
    ).toBe('1 serving 2');
    expect(
      scoringCall(
        match('badminton-21', 'AB').state,
        match('badminton-21', '').config,
        team
      )
    ).toBe('1 all');
  });

  it('calls deuce and advantage in tennis', () => {
    const deuce = match('tennis-official', 'AAABBB', false);
    expect(scoringCall(deuce.state, deuce.config, team)).toBe('Deuce');
    const ad = match('tennis-official', 'AAABBBB', false);
    expect(scoringCall(ad.state, ad.config, team)).toBe('Advantage Dev / Sam');
  });
});

describe('serveSentence', () => {
  it('names server, receiver and court', () => {
    const m = match('badminton-21', '');
    expect(serveSentence(m.state, 'badminton', { team, player })).toBe(
      'Arjun serves to Dev, right court'
    );
  });
});

describe('boundary words', () => {
  it('titles a finished game and the standing', () => {
    const m = match('badminton-21', 'A'.repeat(21));
    expect(boundaryTitle(m.state, m.config)).toEqual({
      lead: 'Game 1 to',
      winner: 'A',
    });
    expect(standing(m.state, m.config, team)).toBe(
      'Arjun / Ravi leads 1–0 in games'
    );
  });

  it('counts the break down', () => {
    expect(breakLabel(107)).toBe('Break, 1:47 left');
    expect(breakLabel(0)).toBe('Break over');
    expect(breakLabel(null)).toBe('Break over');
  });
});
