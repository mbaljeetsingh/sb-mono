import { describe, expect, it } from 'vite-plus/test';
import { getPreset, reduceRacquet, type SportPresetId } from '../index';
import type { RacquetEvent, RacquetState } from '../sports/racquet-shared';
import {
  matchStartEvent,
  type NewRacquetEvent,
  nextGameEvent,
} from './control-derive';
import {
  correctionGames,
  resetGame,
  type ScoreChange,
  toCount,
  typeScore,
} from './score-correction';

type Format = { isDoubles?: boolean; gamesToWin?: number };

/** A match as it stands after `line`, A serving first: rallies by who won
 *  them, and "|" for the next game, as in "B*15 A*21 | A". */
const matchAt = (
  line: string,
  preset: SportPresetId = 'badminton-21',
  { isDoubles = false, ...format }: Format = {}
) => {
  const config = { ...getPreset(preset).config, ...format };
  let log: RacquetEvent[] = [];
  const add = (event: NewRacquetEvent) => {
    const at = log.length;
    log = [...log, { ...event, id: `e${at}`, ts: at } as RacquetEvent];
    return match;
  };
  const set = (change: ScoreChange) => {
    log = change.log;
    return change.event ? add(change.event) : match;
  };
  const match = {
    log: () => log,
    /** By another format, when one is picked later. */
    state: (later: Format = {}) => reduceRacquet(log, { ...config, ...later }),
    add,
    play: (rallies: string) => {
      for (const part of rallies.split(' ').filter(Boolean)) {
        const [side, times = '1'] = part.split('*');
        for (let n = 0; n < Number(times); n += 1) {
          add(
            side === '|'
              ? nextGameEvent(isDoubles)
              : { type: 'point', side: side as 'A' | 'B' }
          );
        }
      }
      return match;
    },
    /** Types scores into the form, by game number, and applies it. */
    correct: (typed: Record<number, string>) => {
      const games = correctionGames(log, config).map((game, i) => {
        const [a = '', b = ''] = typed[i + 1]?.split('-') ?? [];
        return typed[i + 1] ? { a: toCount(a), b: toCount(b) } : game;
      });
      return set(typeScore(log, config, games));
    },
    reset: () => set(resetGame(log, config)),
  };
  add(matchStartEvent('A', isDoubles));
  return match.play(line);
};

/** "21-16 0-0, won 1-0, in play, A serves". */
const read = (state: RacquetState): string => {
  const phase = state.matchOver
    ? `${state.winner} won the match`
    : `${state.betweenGames ? 'between games' : 'in play'}, ${state.servingSide} serves`;
  const games = state.games.map((g) => `${g.a}-${g.b}`).join(' ');
  return `${games}, won ${state.gamesWon.a}-${state.gamesWon.b}, ${phase}`;
};

describe('correcting the score', () => {
  it('reads junk and negatives as zero', () => {
    expect(toCount('')).toBe(0);
    expect(toCount('-3')).toBe(0);
    expect(toCount('12')).toBe(12);
  });

  it.each([
    [
      'a finished game, before the next one is started',
      'B*15 A*21',
      { 1: '21-16' },
      '21-16, won 1-0, between games, A serves',
    ],
    [
      'a finished game, before the first rally of the next',
      'B*15 A*21 |',
      { 1: '21-16' },
      '21-16 0-0, won 1-0, in play, A serves',
    ],
    [
      'a finished game, during the next',
      'B*15 A*21 | B*3',
      { 1: '21-16' },
      '21-16 0-3, won 1-0, in play, B serves',
    ],
    [
      'a finished game, to a score that ends none',
      'A*21 | B*3',
      { 1: '10-15' },
      '10-15 0-3, won 0-1, in play, B serves',
    ],
    [
      'a missing last point',
      'B*15 A*20',
      { 1: '21-15' },
      '21-15, won 1-0, between games, A serves',
    ],
    [
      'a last point too many',
      'B*15 A*21',
      { 1: '20-15' },
      '20-15, won 0-0, in play, A serves',
    ],
    [
      'a last point too many, once the next game is started',
      'B*15 A*21 |',
      { 1: '20-15' },
      '20-15, won 0-0, in play, A serves',
    ],
    [
      'who won a game',
      'A*19 B*21',
      { 1: '21-19' },
      '21-19, won 1-0, between games, A serves',
    ],
    [
      'who won a game, once the next is started',
      'A*19 B*21 |',
      { 1: '21-19' },
      '21-19 0-0, won 1-0, in play, A serves',
    ],
    [
      'who won a game, and with it the match',
      'A*21 | B*21 | A*21',
      { 2: '21-19' },
      '21-0 21-19, won 2-0, A won the match',
    ],
    [
      'the last point of the match, one too many',
      'A*21 | A*21',
      { 2: '20-0' },
      '21-0 20-0, won 1-0, in play, A serves',
    ],
    [
      'the game in play back to its start',
      'A*21 | A*3 B*5',
      { 2: '0-0' },
      '21-0 0-0, won 1-0, in play, A serves',
    ],
    [
      'an earlier game as the one in play, with those after it cleared',
      'B*21 | A*21 | A*3',
      { 1: '15-20', 2: '0-0', 3: '0-0' },
      '15-20, won 0-0, in play, B serves',
    ],
    [
      'the match back to its start',
      'A*21 | B*21 | B*3',
      { 1: '0-0', 2: '0-0', 3: '0-0' },
      '0-0, won 0-0, in play, A serves',
    ],
    [
      'a game that nobody played, which stays in its place',
      'A*21 | B*21 | A*5',
      { 2: '0-0' },
      '21-0 0-0 5-0, won 1-0, in play, A serves',
    ],
  ])('sets %s', (_, line, typed, expected) => {
    expect(read(matchAt(line).correct(typed).state())).toBe(expected);
  });

  it('goes back past a game that nobody played', () => {
    const match = () =>
      matchAt('A*21 | B*21 | A*5').correct({ 2: '0-0' }).play('A');
    expect(read(match().correct({ 1: '20-0', 3: '0-0' }).state())).toBe(
      '20-0, won 0-0, in play, A serves'
    );
    expect(read(match().correct({ 1: '0-0', 3: '0-0' }).state())).toBe(
      '0-0, won 0-0, in play, A serves'
    );
    // Not when the game before is still over.
    expect(read(match().reset().correct({ 1: '21-5' }).state())).toBe(
      '21-5 0-0 0-0, won 1-0, in play, A serves'
    );
  });

  it('leaves the next rally to the next game', () => {
    const match = matchAt('B*15 A*21').correct({ 1: '21-16' });
    expect(read(match.play('B').state())).toBe(
      '21-16 0-1, won 1-0, in play, B serves'
    );
  });

  it('goes on with a match that was ended early', () => {
    const match = matchAt('A*21 | B*3 A*5')
      .add({ type: 'retirement', retiring: 'B' })
      .correct({ 1: '21-1' });
    expect(read(match.state())).toBe('21-1 5-3, won 1-0, in play, A serves');
    expect(match.state().endReason).toBeNull();
  });

  it('goes on with a match that an old correction ended a game early', () => {
    const [won, next] = [
      { a: 21, b: 0 },
      { a: 0, b: 0 },
    ];
    const match = matchAt('A*21 | A*21').add({
      type: 'score.correct',
      games: [won, won, next],
      gamesWon: { a: 2, b: 0 },
    });
    expect(read(match.correct({ 2: '15-21' }).state())).toBe(
      '21-0 15-21 0-0, won 1-1, in play, B serves'
    );
  });

  it('keeps a game that was ended at 7–0', () => {
    const at = (line: string) => matchAt(line, 'table-tennis');
    const end: NewRacquetEvent = { type: 'game.mercy' };
    const second = () => at('B*5 A*11 | B*7').add(end);
    expect(read(second().correct({ 1: '11-4' }).state())).toBe(
      '11-4 0-7, won 1-1, between games, A serves'
    );
    const won = matchAt('A*7', 'table-tennis', { gamesToWin: 1 }).add(end);
    expect(read(won.correct({ 1: '6-0' }).state())).toBe(
      '6-0, won 0-0, in play, B serves'
    );
    expect(read(second().play('|').correct({ 1: '11-4' }).state())).toBe(
      '11-4 0-7 0-0, won 1-1, in play, A serves'
    );
    expect(read(second().reset().state())).toBe(
      '11-5 0-0, won 1-0, in play, B serves'
    );
    // Typed, it may still be going on.
    expect(read(at('A*5').correct({ 1: '7-0' }).state())).toBe(
      '7-0, won 0-0, in play, B serves'
    );
  });

  it('goes by the format of the moment, when another is picked later', () => {
    const oneGame = { gamesToWin: 1 };
    const missed = matchAt('B*15 A*20', 'badminton-21', oneGame);
    missed.correct({ 1: '21-15' });
    expect(read(missed.state())).toBe('21-15, won 1-0, A won the match');
    expect(read(missed.state({ gamesToWin: 2 }))).toBe(
      '21-15, won 1-0, between games, A serves'
    );
    const started = matchAt('A*21 |').correct({ 1: '21-16' });
    expect(read(started.state(oneGame))).toBe(
      '21-16, won 1-0, A won the match'
    );
    const short = matchAt('B*10 A*13', 'badminton-15').correct({ 1: '15-10' });
    expect(
      read(reduceRacquet(short.log(), getPreset('badminton-21').config))
    ).toBe('15-10, won 0-0, in play, A serves');
  });

  it('says what it came to, for pages from before the typed games', () => {
    const typed = matchAt('B*15 A*20').correct({ 1: '21-15' }).log().at(-1);
    const score = [{ a: 21, b: 15 }];
    expect(typed).toMatchObject({
      typedGames: score,
      games: score,
      gamesWon: { a: 1, b: 0 },
    });
  });

  it('keeps the serve and the courts of a game it leaves alone', () => {
    // A won game 1 and lost its one serve of game 2.
    const match = matchAt('A*11 | B', 'pickleball-official', {
      isDoubles: true,
    });
    const { games: _, ...before } = match.state();
    const { games, ...after } = match.correct({ 1: '11-4' }).state();
    expect(games).toEqual([
      { a: 11, b: 4 },
      { a: 0, b: 0 },
    ]);
    expect(after).toEqual(before);
    // Won on a red card, so B serves on into game 2.
    const carded = matchAt('A*10 B', 'pickleball-official');
    carded.add({ type: 'penalty', side: 'B', card: 'red' });
    expect(read(carded.correct({ 1: '11-1' }).state())).toBe(
      '11-1, won 1-0, between games, B serves'
    );
  });

  it('counts the interval once in every game', () => {
    const back = matchAt('A*12').correct({ 1: '10-0' });
    expect(back.play('A').state().atInterval).toBe(true);
    const past = matchAt('B*10').correct({ 1: '12-10' });
    expect(past.play('B').state().atInterval).toBe(false);
  });

  it('knows set two in classic squash', () => {
    const setTwo = () =>
      matchAt('A*8 B B*8', 'squash-classic').add({
        type: 'game.target',
        to: 10,
      });
    expect(read(setTwo().correct({ 1: '9-8' }).state())).toBe(
      '9-8, won 0-0, in play, B serves'
    );
    expect(read(setTwo().correct({ 1: '10-8' }).state())).toBe(
      '10-8, won 1-0, between games, A serves'
    );
    // Never at 8–all, so it was to 9.
    expect(read(setTwo().correct({ 1: '7-9' }).state())).toBe(
      '7-9, won 0-1, between games, B serves'
    );
    // Over at 10: back at 8–all it is still to 10, also once the next game is
    // listed.
    for (const line of ['B*2', 'B*2 |']) {
      const back = setTwo().play(line).correct({ 1: '8-8' }).play('B');
      expect(read(back.state())).toBe('8-9, won 0-0, in play, B serves');
    }
    // The next game is to 9 again.
    const next = setTwo().play('B*2').correct({ 1: '9-10' }).play('B*9');
    expect(read(next.state())).toBe(
      '9-10 0-9, won 0-2, between games, B serves'
    );
    // Chosen in game 2, and not for game 1.
    const second = matchAt('A*9 | A*8 B B*8', 'squash-classic');
    second.add({ type: 'game.target', to: 10 }).correct({ 1: '9-8', 2: '0-0' });
    expect(read(second.state())).toBe('9-8 0-0, won 1-0, in play, A serves');
  });
});

describe('a correction that is put right', () => {
  it('leaves nothing of the slip', () => {
    const match = matchAt('B*4 A*7 B', 'pickleball-official', {
      isDoubles: true,
    });
    const before = match.log();
    match.correct({ 1: '15-3' });
    expect(read(match.state())).toContain('between games');
    match.correct({ 1: '5-4' });
    expect(match.log().slice(0, -1)).toEqual(before);
    match.correct({ 1: '5-3' });
    expect(match.log()).toEqual(before);
  });

  it('has the games back that it ended the match without', () => {
    const match = matchAt('A*21 | B*21 | B*3 A*5').correct({ 2: '21-15' });
    expect(read(match.state())).toBe('21-0 21-15, won 2-0, A won the match');
    expect(read(match.correct({ 2: '15-21' }).state())).toBe(
      '21-0 15-21 5-3, won 1-1, in play, A serves'
    );
  });

  it('leaves nothing of it past a change of ends, a timeout or a warning', () => {
    const match = matchAt('A*21 | B*21 | B*3 A*5');
    const before = match.log();
    match.correct({ 2: '21-15' }).add({ type: 'sides.swap' });
    match.add({ type: 'timeout.start', side: 'A', kind: 'medical' });
    match.add({ type: 'penalty', side: 'A', card: 'yellow' });
    match.correct({ 2: '0-21' });
    expect(read(match.state())).toBe(
      '21-0 0-21 5-3, won 1-1, in play, A serves'
    );
    expect(match.state().sidesSwapped).toBe(true);
    expect(match.log()).toHaveLength(before.length + 3);
  });

  it('is logged only when something else is typed', () => {
    const match = matchAt('A*21 | A*21 | A').correct({});
    expect(match.log().some(({ type }) => type === 'score.correct')).toBe(
      false
    );
    const typed = match.correct({ 1: '21-3' }).log();
    expect(match.correct({}).log()).toEqual(typed);
  });

  it('goes on from a reset, unless it takes that back', () => {
    const played = matchAt('A*21 | A*3 B*5');
    const before = played.log();
    played.reset().correct({ 2: '3-5' });
    expect(played.log()).toEqual(before);
    const reset = matchAt('A*21 | A*3 B*5').reset().correct({ 2: '2-0' });
    expect(read(reset.state())).toBe('21-0 2-0, won 1-0, in play, A serves');
    expect(reset.log().filter((e) => e.type === 'score.correct')).toHaveLength(
      2
    );
  });
});

describe('correcting a tennis score', () => {
  const FIRST_SET = 'B*16 A*24';
  const at = (line: string) => matchAt(line, 'tennis-official');

  it('stays between sets', () => {
    const match = at(FIRST_SET);
    expect(read(match.state())).toMatch(/^6-4, won 1-0, between games/);
    expect(read(match.correct({ 1: '6-3' }).state())).toBe(
      // Nine games played, not ten: the other side opens the next set.
      '6-3, won 1-0, between games, B serves'
    );
  });

  it('keeps the first game of a set, with its points', () => {
    const state = at(`${FIRST_SET} | A A B`).correct({ 1: '6-3' }).state();
    expect(read(state)).toContain('6-3 0-0, won 1-0, in play');
    expect(state.points).toEqual({ a: 2, b: 1 });
  });

  it.each<SportPresetId>(['tennis-official', 'padel-official'])(
    'keeps them when the set goes back to 0-0 in %s',
    (preset) => {
      const inSecondGame = () => matchAt('A*4 A A B', preset);
      const state = inSecondGame().correct({ 1: '0-0' }).state();
      expect(read(state)).toBe('0-0, won 0-0, in play, A serves');
      expect(state.points).toEqual({ a: 2, b: 1 });
      expect(inSecondGame().correct({ 1: '0-1' }).state().points).toEqual({
        a: 2,
        b: 1,
      });
      // Starting the game over is what clears them.
      expect(inSecondGame().reset().state().points).toEqual({ a: 0, b: 0 });
    }
  );

  it('keeps them in a match that was ended early', () => {
    const match = at(`${FIRST_SET} | A A B`);
    match.add({ type: 'retirement', retiring: 'B' }).correct({ 1: '6-3' });
    expect(read(match.state())).toContain('6-3 0-0, won 1-0, in play');
    expect(match.state().points).toEqual({ a: 2, b: 1 });
  });

  it('goes back into a set, while the next has only points', () => {
    const state = at(`${FIRST_SET} | A A B`).correct({ 1: '5-4' }).state();
    expect(read(state)).toMatch(/^5-4, won 0-0, in play/);
    expect(state.points).toEqual({ a: 0, b: 0 });
  });

  it('drops the points of a game that is over, or not in play', () => {
    const over = at('B*16 A*20 A A').correct({ 1: '6-4' }).state();
    expect(read(over)).toMatch(/^6-4, won 1-0, between games/);
    expect(over.points).toEqual({ a: 0, b: 0 });
    const reopened = at('A*24 | A*24').correct({ 2: '5-0' }).state();
    expect(read(reopened)).toMatch(/^6-0 5-0, won 1-0, in play/);
    expect(reopened.points).toEqual({ a: 0, b: 0 });
  });

  describe('with a match tiebreak', () => {
    const LEVEL = 'A*24 | B*24';
    const tiebreak = (line: string) => matchAt(line, 'tennis-match-tiebreak');

    it.each([
      ['0-1', '0-1, won 1-2, B won the match'],
      ['7-10', '7-10, won 1-2, B won the match'],
      ['5-3', '5-3, won 1-1, in play'],
    ])('reads %s as its score', (typed, expected) => {
      const match = tiebreak(`${LEVEL} | A*4 B*3`).correct({ 3: typed });
      expect(read(match.state())).toContain(`6-0 0-6 ${expected}`);
    });

    it('keeps its points out of an ordinary game', () => {
      const match = tiebreak(`${LEVEL} | A*5`).correct({ 1: '6-6' });
      const { points, inTiebreak } = match.state();
      expect(points).toEqual({ a: 0, b: 0 });
      expect(inTiebreak).toBe(false);
    });

    it('has none in a match of one set', () => {
      const match = matchAt('A*12 B*4', 'tennis-match-tiebreak', {
        gamesToWin: 1,
      });
      expect(read(match.correct({ 1: '1-0' }).state())).toContain('in play');
    });
  });
});

describe('resetting a game', () => {
  it.each<[string, string, string, SportPresetId?]>([
    ['the first', 'A*3 B*5', '0-0, won 0-0, in play, A serves'],
    ['a later one', 'A*21 | A*3 B*5', '21-0 0-0, won 1-0, in play, A serves'],
    [
      'the one just finished, and its win',
      'A*3 B*21',
      '0-0, won 0-0, in play, A serves',
    ],
    [
      'the one that won the match',
      'B*21 | A*21 | B*21',
      '0-21 21-0 0-0, won 1-1, in play, A serves',
    ],
    [
      'one that has only lost serves',
      'A*11 | B',
      '11-0 0-0, won 1-0, in play, A serves',
      'pickleball-official',
    ],
  ])('starts over %s', (_, line, expected, preset) => {
    expect(read(matchAt(line, preset).reset().state())).toBe(expected);
  });

  it('keeps a finished game that was typed with a score that ends none', () => {
    const match = matchAt('A*21 | B*3').correct({ 1: '10-15' }).reset();
    expect(read(match.state())).toBe('10-15 0-0, won 0-1, in play, B serves');
  });

  it('stays in its place after a game that nobody played', () => {
    const match = () =>
      matchAt('A*21 | B*21 | A*5').correct({ 2: '0-0' }).play('B');
    // Game 1 has the last winner, who serves first.
    const expected = '21-0 0-0 0-0, won 1-0, in play, A serves';
    expect(read(match().reset().state())).toBe(expected);
    expect(read(match().correct({ 3: '0-0' }).state())).toBe(expected);
    const unwon = matchAt('B*21 | B A*3').correct({ 1: '0-0' }).play('B');
    expect(read(unwon.reset().state())).toBe(
      '0-0 0-0, won 0-0, in play, A serves'
    );
  });

  it('has nothing to do where none has begun', () => {
    for (const match of [
      matchAt(''),
      matchAt('A*21 |'),
      matchAt('A*24', 'tennis-official'),
      matchAt('A*20', 'tennis-official'),
    ]) {
      const before = match.log();
      expect(match.reset().log()).toEqual(before);
    }
  });

  it('clears only the points under tennis scoring', () => {
    const match = matchAt('A*20 B*4 A A', 'tennis-official').reset();
    expect(read(match.state())).toBe('5-1, won 0-0, in play, A serves');
    expect(match.state().points).toEqual({ a: 0, b: 0 });
  });
});
