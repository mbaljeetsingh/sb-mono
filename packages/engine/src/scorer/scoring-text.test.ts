import { describe, expect, it } from 'vite-plus/test';
import {
  getPreset,
  type RacquetEvent as MatchEvent,
  type SideId,
  type SportPresetId,
} from '../index';
import {
  breakLabel,
  boundaryTitle,
  earlyEndUndo,
  gameEndBoundary,
  scoringCall,
  serveSentence,
  standing,
  undoLog,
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
    ...winners
      .split('')
      .map((w) =>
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

  it('describes undoing the end of a game at 7–0', () => {
    const m = match('table-tennis', 'B'.repeat(7));
    const end = { type: 'game.mercy', id: 'end', ts: 99_000 };
    const events = [...m.events, end] as MatchEvent[];
    expect(undoSummary(events, m.reduce, m.config, team)).toBe(
      'End of game 1, 7–0'
    );
  });

  it('describes undoing a swap of partners', () => {
    const m = match('badminton-21', `${'A'.repeat(21)}|`);
    const swap = { type: 'partners.swap', side: 'B', id: 'swap', ts: 99_000 };
    const events = [...m.events, swap] as MatchEvent[];
    expect(undoSummary(events, m.reduce, m.config, team)).toBe(
      'Partner swap, Dev / Sam'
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
    expect(undoSummary(m.events, m.reduce, m.config, team)).toBe(
      'Retirement, back to 1–2'
    );
    expect(undoLog(m.events, m.state).map((e) => e.id)).toEqual(
      m.events.slice(0, -1).map((e) => e.id)
    );
    const bar = gameEndBoundary(m.events, m.reduce, m.config, m.state, team);
    expect(bar.undoLabel).toBe('Undo retirement');
    expect(bar.backTo).toBe('Back to 1–2');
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

describe('gameEndBoundary', () => {
  it('says who took the game, the standing and what comes next', () => {
    const m = match('badminton-21', `${'B'.repeat(21)}|${'A'.repeat(20)}BA`);
    const bar = gameEndBoundary(m.events, m.reduce, m.config, m.state, team);
    expect(bar.lead).toBe('Game 2 to');
    expect(bar.winner).toEqual({ side: 'A', name: 'Arjun / Ravi' });
    expect(bar.detail).toBe(
      '21–1, one game each. Court taps are paused until game 3 starts, so a stray tap can’t score it.'
    );
    expect(bar.undoLabel).toBe('Undo point');
    expect(bar.backTo).toBe('Back to 20–1');
    expect(bar.nextLabel).toBe('Start game 3');
    expect(bar.isMatchOver).toBe(false);
  });

  it('takes back a correction, not a point, when that ended the game', () => {
    const m = match('badminton-21', 'A'.repeat(19) + 'B'.repeat(21));
    const fix = {
      type: 'score.correct',
      typedGames: [{ a: 21, b: 19 }],
      id: 'fix',
      ts: 99_000,
    };
    const events = [...m.events, fix] as MatchEvent[];
    const state = m.reduce([...events], m.config);
    const bar = gameEndBoundary(events, m.reduce, m.config, state, team);
    expect(bar.winner?.side).toBe('A');
    expect(bar.undoLabel).toBe('Undo correction');
    expect(bar.backTo).toBe('Back to 19–21');
    expect(undoSummary(events, m.reduce, m.config, team)).toBe(
      'Score correction'
    );
  });

  it('takes back the end of a game at 7–0, not its last point', () => {
    const m = match('table-tennis', 'B'.repeat(7));
    const end = { type: 'game.mercy', id: 'end', ts: 99_000 };
    const events = [...m.events, end] as MatchEvent[];
    const state = m.reduce([...events], m.config);
    const bar = gameEndBoundary(events, m.reduce, m.config, state, team);
    expect(bar.lead).toBe('Game 1 to');
    expect(bar.winner?.side).toBe('B');
    expect(bar.undoLabel).toBe('Undo win');
    expect(bar.backTo).toBe('Back to 7–0');
    expect(bar.breakSince).toBe(99_000);
  });

  it('names the side ahead at 7–0 first, whoever won the last rally', () => {
    const m = match('table-tennis', 'AAAAAAB');
    const typedGames = [{ a: 7, b: 0 }];
    const typed = {
      type: 'score.correct',
      typedGames,
      id: 'typed',
      ts: 98_000,
    };
    const end = { type: 'game.mercy', id: 'end', ts: 99_000 };
    const events = [...m.events, typed, end] as MatchEvent[];
    const state = m.reduce([...events], m.config);
    const bar = gameEndBoundary(events, m.reduce, m.config, state, team);
    expect(bar.winner?.side).toBe('A');
    expect(bar.backTo).toBe('Back to 7–0');
  });

  it('names it first too when the match then ends early in the break', () => {
    const m = match('table-tennis', 'A'.repeat(7));
    const end = { type: 'game.mercy', id: 'end', ts: 98_000 };
    const gone = { type: 'retirement', retiring: 'A', id: 'gone', ts: 99_000 };
    const events = [...m.events, end, gone] as MatchEvent[];
    const state = m.reduce([...events], m.config);
    const bar = gameEndBoundary(events, m.reduce, m.config, state, team);
    expect(bar.winner?.side).toBe('B');
    expect(bar.backTo).toBe('Back to 7–0');
  });

  it('counts the break from what ended the game', () => {
    const m = match('badminton-21', 'A'.repeat(20));
    const after = (...events: object[]) => {
      const log = [...m.events, ...events].map((event, i) => ({
        ...event,
        id: `e${i}`,
        ts: i,
      })) as MatchEvent[];
      const state = m.reduce([...log], m.config);
      return gameEndBoundary(log, m.reduce, m.config, state, team).breakSince;
    };
    const wins = { type: 'point', side: 'A' };
    const typed = { type: 'score.correct', typedGames: [{ a: 21, b: 1 }] };
    const timeout = { type: 'timeout.start', side: 'A', kind: 'medical' };
    // The match.start and 20 rallies come first.
    expect(after(wins, typed, timeout)).toBe(21);
    expect(after(timeout, typed)).toBe(22);
    expect(after(timeout, { type: 'penalty', side: 'B', card: 'red' })).toBe(
      22
    );
  });

  it('lists the games once the match is over', () => {
    const m = match('badminton-21', `${'A'.repeat(21)}|${'A'.repeat(21)}`);
    const bar = gameEndBoundary(m.events, m.reduce, m.config, m.state, team);
    expect(bar.lead).toBe('Match to');
    expect(bar.detail).toBe(
      '21–0, 21–0. Court taps are paused, so check the last rally before you finish.'
    );
    expect(bar.nextLabel).toBe('Finish');
    expect(bar.isMatchOver).toBe(true);
  });
});
