import { describe, expect, it } from 'vite-plus/test';
import type { RacquetEvent, SideId } from '../../racquet-shared';
import { applyUndo, badminton15, badminton21, reduce } from '../index';
import { getPreset } from '../../../registry';

let nextId = 0;
const ev = (
  type: RacquetEvent['type'],
  extra: Record<string, unknown> = {}
): RacquetEvent =>
  ({
    id: `e${nextId++}`,
    ts: Date.now() + nextId,
    type,
    ...extra,
  }) as RacquetEvent;

const start = (server: SideId = 'A'): RacquetEvent =>
  ev('match.start', { serverSide: server, serverCourt: 'right' });
const point = (side: SideId): RacquetEvent => ev('point', { side });
const points = (sequence: SideId[]): RacquetEvent[] => sequence.map(point);

describe('match-state events', () => {
  it('walkover ends match with named winner', () => {
    const s = reduce(
      [start('A'), ev('walkover', { winner: 'B' })],
      badminton21
    );
    expect(s.matchOver).toBe(true);
    expect(s.winner).toBe('B');
    expect(s.endReason).toBe('walkover');
    expect(s.gamesWon).toEqual({ a: 0, b: 0 });
  });

  it('ignores a second walkover on an already-decided match', () => {
    const s = reduce(
      [
        start('A'),
        ev('walkover', { winner: 'B' }),
        ev('walkover', { winner: 'A' }),
      ],
      badminton21
    );
    expect(s.winner).toBe('B');
    expect(s.endReason).toBe('walkover');
  });

  it('does not let a walkover overturn a match won on court', () => {
    const s = reduce(
      [
        start('A'),
        ev('score.correct', {
          games: [
            { a: 21, b: 19 },
            { a: 21, b: 17 },
          ],
          gamesWon: { a: 2, b: 0 },
        }),
        ev('walkover', { winner: 'B' }),
      ],
      badminton21
    );
    expect(s.matchOver).toBe(true);
    expect(s.winner).toBe('A');
    expect(s.endReason).toBe('normal');
  });

  it('retirement awards win to the non-retiring side', () => {
    const seq = [
      start('A'),
      point('A'),
      point('A'),
      ev('retirement', { retiring: 'A' }),
    ];
    const s = reduce(seq, badminton21);
    expect(s.matchOver).toBe(true);
    expect(s.winner).toBe('B');
    expect(s.endReason).toBe('retirement');
  });

  it('default awards win to the non-defaulted side', () => {
    const s = reduce(
      [start('A'), ev('default', { defaulted: 'B' })],
      badminton21
    );
    expect(s.matchOver).toBe(true);
    expect(s.winner).toBe('A');
    expect(s.endReason).toBe('default');
  });

  it('timeout.start sets timeout state; timeout.end clears it', () => {
    const seq: RacquetEvent[] = [
      start('A'),
      ev('timeout.start', { side: 'A', kind: 'standard' }),
    ];
    const mid = reduce(seq, badminton21);
    expect(mid.timeout).toEqual({ side: 'A', kind: 'standard' });
    const after = reduce(
      [...seq, ev('timeout.end', { side: 'A' })],
      badminton21
    );
    expect(after.timeout).toBeNull();
  });

  it('suspension flag toggles', () => {
    const seq: RacquetEvent[] = [
      start('A'),
      ev('suspension.start', { reason: 'rain' }),
    ];
    expect(reduce(seq, badminton21).suspended).toBe(true);
    expect(reduce([...seq, ev('suspension.end')], badminton21).suspended).toBe(
      false
    );
  });

  it('score.correct overwrites scores', () => {
    const seq: RacquetEvent[] = [
      start('A'),
      ev('score.correct', {
        games: [
          { a: 21, b: 19 },
          { a: 14, b: 11 },
        ],
        gamesWon: { a: 1, b: 0 },
      }),
    ];
    const s = reduce(seq, badminton21);
    expect(s.games).toEqual([
      { a: 21, b: 19 },
      { a: 14, b: 11 },
    ]);
    expect(s.gamesWon).toEqual({ a: 1, b: 0 });
    expect(s.matchOver).toBe(false);
  });

  it('score.correct can declare match over by setting gamesWon to threshold', () => {
    const seq: RacquetEvent[] = [
      start('A'),
      ev('score.correct', {
        games: [
          { a: 21, b: 19 },
          { a: 21, b: 17 },
        ],
        gamesWon: { a: 2, b: 0 },
      }),
    ];
    const s = reduce(seq, badminton21);
    expect(s.matchOver).toBe(true);
    expect(s.winner).toBe('A');
  });

  it('score.correct with tied gamesWon at threshold never declares a winner', () => {
    // Fat-fingered {2,2} in a best-of-3 is an impossible state — the old
    // `a > b ? "A" : "B"` resolution silently crowned B on any tie.
    const seq: RacquetEvent[] = [
      start('A'),
      ev('score.correct', {
        games: [{ a: 5, b: 3 }],
        gamesWon: { a: 2, b: 2 },
      }),
    ];
    const s = reduce(seq, badminton21);
    expect(s.matchOver).toBe(false);
    expect(s.winner).toBe(null);
  });

  it('game.end clears stale game/interval flags for the new game', () => {
    // A manual game-end at 20-5 starts a fresh 0-0 game; carrying the leader's
    // game point forward showed "GAME PT" at 0-0.
    const seq: RacquetEvent[] = [start('A')];
    for (let i = 0; i < 20; i++) seq.push(point('A'));
    for (let i = 0; i < 5; i++) seq.push(point('B'));
    const s = reduce([...seq, ev('game.end')], badminton21);
    expect(s.games[s.games.length - 1]).toEqual({ a: 0, b: 0 });
    expect(s.gamePoint).toEqual({ a: false, b: false });
    expect(s.isGamePoint).toBe(false);
    expect(s.atInterval).toBe(false);
  });

  it('score.correct recomputes game point from the corrected score', () => {
    // Correcting to 20-5 puts A one point from the game. Clearing the flags
    // instead of recomputing left the chip/pill hidden until the next rally.
    const seq: RacquetEvent[] = [
      start('A'),
      ev('score.correct', {
        games: [{ a: 20, b: 5 }],
        gamesWon: { a: 0, b: 0 },
      }),
    ];
    const s = reduce(seq, badminton21);
    expect(s.gamePoint).toEqual({ a: true, b: false });
    expect(s.isGamePoint).toBe(true);
    expect(s.matchPoint).toEqual({ a: false, b: false });
    expect(s.isMatchPoint).toBe(false);
  });

  it('score.correct recomputes match point when the game would clinch', () => {
    const seq: RacquetEvent[] = [
      start('A'),
      ev('score.correct', {
        games: [
          { a: 21, b: 19 },
          { a: 6, b: 20 },
        ],
        gamesWon: { a: 1, b: 0 },
      }),
    ];
    const s = reduce(seq, badminton21);
    expect(s.gamePoint).toEqual({ a: false, b: true });
    // B winning game 2 only levels the match at 1-1, so it is not match point.
    expect(s.matchPoint).toEqual({ a: false, b: false });
  });

  it('score.correct leaves flags clear when the correction ends the match', () => {
    const seq: RacquetEvent[] = [
      start('A'),
      ev('score.correct', {
        games: [
          { a: 21, b: 19 },
          { a: 21, b: 17 },
        ],
        gamesWon: { a: 2, b: 0 },
      }),
    ];
    const s = reduce(seq, badminton21);
    expect(s.matchOver).toBe(true);
    expect(s.gamePoint).toEqual({ a: false, b: false });
    expect(s.matchPoint).toEqual({ a: false, b: false });
  });
});

describe('badminton 21-point — basic scoring', () => {
  it('starts 0-0 with A serving from right court', () => {
    const s = reduce([start('A')], badminton21);
    expect(s.games).toEqual([{ a: 0, b: 0 }]);
    expect(s.servingSide).toBe('A');
    expect(s.serverCourt).toBe('right');
    expect(s.matchOver).toBe(false);
  });

  it('awards points correctly and rotates server (rally scoring)', () => {
    const s = reduce(
      [start('A'), point('A'), point('B'), point('B')],
      badminton21
    );
    expect(s.games[0]).toEqual({ a: 1, b: 2 });
    expect(s.servingSide).toBe('B');
    expect(s.serverCourt).toBe('right'); // B's score = 2 (even)
  });

  it('puts server on left court when server score is odd', () => {
    const s = reduce([start('A'), point('A')], badminton21);
    expect(s.servingSide).toBe('A');
    expect(s.serverCourt).toBe('left');
  });
});

describe('badminton 21-point — game win conditions', () => {
  it('wins at 21-19 (margin of 2)', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 19; i++) seq.push('A', 'B');
    seq.push('A', 'A'); // A reaches 21, B at 19
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.games[0]).toEqual({ a: 21, b: 19 });
    expect(s.gamesWon).toEqual({ a: 1, b: 0 });
    expect(s.betweenGames).toBe(true);
    expect(s.matchOver).toBe(false);
  });

  it('does not win at 21-20 (must clear by 2)', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 20; i++) seq.push('A', 'B');
    seq.push('A');
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.games[0]).toEqual({ a: 21, b: 20 });
    expect(s.gamesWon).toEqual({ a: 0, b: 0 });
    expect(s.betweenGames).toBe(false);
  });

  it('continues past 21 in deuce (e.g., 22-20)', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 20; i++) seq.push('A', 'B'); // 20-20
    seq.push('A', 'A');
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.games[0]).toEqual({ a: 22, b: 20 });
    expect(s.gamesWon).toEqual({ a: 1, b: 0 });
  });

  it('caps at 30: 30-29 wins regardless of margin rule', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 29; i++) seq.push('A', 'B'); // 29-29
    seq.push('A');
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.games[0]).toEqual({ a: 30, b: 29 });
    expect(s.gamesWon).toEqual({ a: 1, b: 0 });
  });
});

describe('badminton 21-point — interval flag', () => {
  it('flags interval the first time a side reaches 11', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 11; i++) seq.push('A');
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.atInterval).toBe(true);
    expect(s.games[0]).toEqual({ a: 11, b: 0 });
  });

  it('does not re-flag interval on the next point', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 11; i++) seq.push('A');
    seq.push('B');
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.atInterval).toBe(false);
  });
});

describe('badminton 21-point — game/match points', () => {
  it('flags game point at 20-x where x < 20', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 20; i++) seq.push('A');
    for (let i = 0; i < 5; i++) seq.push('B');
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.games[0]).toEqual({ a: 20, b: 5 });
    expect(s.isGamePoint).toBe(true);
    expect(s.isMatchPoint).toBe(false);
  });

  it('attributes game point to the receiver, not the serving side', () => {
    // 20-5 with B winning the last rally: B serves, but A is at game point.
    // Regression: UI used to pin the GAME PT chip on whoever was serving.
    const seq: SideId[] = [];
    for (let i = 0; i < 20; i++) seq.push('A');
    for (let i = 0; i < 5; i++) seq.push('B');
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.servingSide).toBe('B');
    expect(s.gamePoint).toEqual({ a: true, b: false });
    expect(s.matchPoint).toEqual({ a: false, b: false });
  });

  it('flags both sides at game point at 29-29 (cap point)', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 29; i++) seq.push('A', 'B'); // 29-29
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.games[0]).toEqual({ a: 29, b: 29 });
    expect(s.gamePoint).toEqual({ a: true, b: true });
  });

  it('flags match point when game-winning point would also clinch the match', () => {
    const g1: SideId[] = [];
    for (let i = 0; i < 21; i++) g1.push('A');
    const g2: SideId[] = [];
    for (let i = 0; i < 20; i++) g2.push('A');
    const s = reduce([start('A'), ...points([...g1, ...g2])], badminton21);
    expect(s.gamesWon.a).toBe(1);
    expect(s.isMatchPoint).toBe(true);
  });

  it('attributes match point to the receiver, not the serving side', () => {
    // A takes game 1, leads 20-5 in game 2, then B wins rallies (B serves).
    // A is at match point while receiving.
    const seq: SideId[] = [];
    for (let i = 0; i < 21; i++) seq.push('A'); // game 1 to A
    for (let i = 0; i < 20; i++) seq.push('A');
    for (let i = 0; i < 5; i++) seq.push('B'); // 20-5, B serving
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.servingSide).toBe('B');
    expect(s.matchPoint).toEqual({ a: true, b: false });
    expect(s.gamePoint).toEqual({ a: true, b: false });
  });

  it('clears per-side flags once the game is won', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 21; i++) seq.push('A');
    const s = reduce([start('A'), ...points(seq)], badminton21);
    expect(s.gamePoint).toEqual({ a: false, b: false });
    expect(s.matchPoint).toEqual({ a: false, b: false });
  });
});

describe('badminton — deuce', () => {
  /**
   * Level score at `n`–`n`, reached by strict alternation. Front-loading one
   * side (20 × A then 20 × B) works up to 20–20 but not beyond: 29 × A ends the
   * game at 21–0 long before B starts scoring. Alternating never opens a
   * 2-point gap, so it walks cleanly through the extension to the 29–29 cap.
   */
  const levelAt = (n: number): RacquetEvent[] =>
    points(
      Array.from({ length: n * 2 }, (_, i): SideId => (i % 2 === 0 ? 'A' : 'B'))
    );

  it('flags 20-20 in a 21-point game', () => {
    const s = reduce([start('A'), ...levelAt(20)], badminton21);
    expect(s.games[0]).toEqual({ a: 20, b: 20 });
    expect(s.isDeuce).toBe(true);
    // Deuce and game point are mutually exclusive — at 20–20 neither side wins
    // with the next point.
    expect(s.isGamePoint).toBe(false);
  });

  it('is false before the extension (19-19) and after a break (21-20)', () => {
    const at19 = reduce([start('A'), ...levelAt(19)], badminton21);
    expect(at19.isDeuce).toBe(false);

    const at2120 = reduce(
      [start('A'), ...levelAt(20), point('A')],
      badminton21
    );
    expect(at2120.games[0]).toEqual({ a: 21, b: 20 });
    expect(at2120.isDeuce).toBe(false);
    expect(at2120.gamePoint).toEqual({ a: true, b: false });
  });

  it('re-flags on every subsequent level score (21-21, 22-22)', () => {
    const s = reduce(
      [start('A'), ...levelAt(20), point('A'), point('B')],
      badminton21
    );
    expect(s.games[0]).toEqual({ a: 21, b: 21 });
    expect(s.isDeuce).toBe(true);
  });

  it('yields to GAME POINT at the 29-29 cap, where the next point wins', () => {
    const s = reduce([start('A'), ...levelAt(29)], badminton21);
    expect(s.games[0]).toEqual({ a: 29, b: 29 });
    expect(s.isDeuce).toBe(false);
    expect(s.gamePoint).toEqual({ a: true, b: true });
  });

  it('flags 14-14 in the 15-point variant', () => {
    const s = reduce([start('A'), ...levelAt(14)], badminton15);
    expect(s.isDeuce).toBe(true);
    expect(s.isGamePoint).toBe(false);
  });

  it('is deuce AND match point-adjacent: deciding game defers to match point', () => {
    // A leads 1–0 in a BO3; game 2 reaches 20–20. Neither side wins next point,
    // so deuce shows rather than MATCH POINT.
    const s = reduce(
      [
        start('A'),
        ev('score.correct', {
          games: [
            { a: 21, b: 10 },
            { a: 20, b: 20 },
          ],
          gamesWon: { a: 1, b: 0 },
        }),
      ],
      badminton21
    );
    expect(s.isDeuce).toBe(true);
    expect(s.isMatchPoint).toBe(false);
    // One more point to A → 21–20, now A is at match point and deuce clears.
    const after = reduce(
      [
        start('A'),
        ev('score.correct', {
          games: [
            { a: 21, b: 10 },
            { a: 20, b: 20 },
          ],
          gamesWon: { a: 1, b: 0 },
        }),
        point('A'),
      ],
      badminton21
    );
    expect(after.isDeuce).toBe(false);
    expect(after.matchPoint).toEqual({ a: true, b: false });
  });

  it('clears when a new game starts and when the match ends', () => {
    const viaGameEnd = reduce(
      [start('A'), ...levelAt(20), point('A'), point('A'), ev('game.end')],
      badminton21
    );
    expect(viaGameEnd.isDeuce).toBe(false);

    const viaWalkover = reduce(
      [start('A'), ...levelAt(20), ev('walkover', { winner: 'A' })],
      badminton21
    );
    expect(viaWalkover.isDeuce).toBe(false);
  });

  it('survives an undo round-trip back into deuce', () => {
    const seq = [start('A'), ...levelAt(20), point('A')];
    const before = reduce(seq, badminton21);
    expect(before.isDeuce).toBe(false);
    const after = reduce(applyUndo(seq), badminton21);
    expect(after.games[0]).toEqual({ a: 20, b: 20 });
    expect(after.isDeuce).toBe(true);
  });
});

describe('badminton 21-point — match win (best of 3)', () => {
  it('ends match when a side wins 2 games', () => {
    const winGameForA: SideId[] = [];
    for (let i = 0; i < 21; i++) winGameForA.push('A');
    const seq = [start('A'), ...points([...winGameForA, ...winGameForA])];
    const s = reduce(seq, badminton21);
    expect(s.matchOver).toBe(true);
    expect(s.winner).toBe('A');
    expect(s.gamesWon).toEqual({ a: 2, b: 0 });
  });

  it('ignores points after match is over', () => {
    const winGameForA: SideId[] = [];
    for (let i = 0; i < 21; i++) winGameForA.push('A');
    const events = [
      start('A'),
      ...points([...winGameForA, ...winGameForA, 'A', 'A']),
    ];
    const s = reduce(events, badminton21);
    expect(s.matchOver).toBe(true);
    expect(s.gamesWon).toEqual({ a: 2, b: 0 });
  });

  it('handles a 3-game match (2-1) correctly', () => {
    const winA: SideId[] = [];
    for (let i = 0; i < 21; i++) winA.push('A');
    const winB: SideId[] = [];
    for (let i = 0; i < 21; i++) winB.push('B');
    const events = [start('A'), ...points([...winA, ...winB, ...winA])];
    const s = reduce(events, badminton21);
    expect(s.matchOver).toBe(true);
    expect(s.winner).toBe('A');
    expect(s.gamesWon).toEqual({ a: 2, b: 1 });
    expect(s.games.length).toBe(3);
  });
});

describe('badminton 15-point variant', () => {
  it('wins game at 15 with margin of 2 (deuce continues)', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 14; i++) seq.push('A', 'B'); // 14-14
    seq.push('A', 'A');
    const s = reduce([start('A'), ...points(seq)], badminton15);
    expect(s.games[0]).toEqual({ a: 16, b: 14 });
    expect(s.gamesWon).toEqual({ a: 1, b: 0 });
  });

  it('caps 15-pt variant at 21', () => {
    const seq: SideId[] = [];
    for (let i = 0; i < 20; i++) seq.push('A', 'B'); // 20-20
    seq.push('B');
    const s = reduce([start('A'), ...points(seq)], badminton15);
    expect(s.games[0]).toEqual({ a: 20, b: 21 });
    expect(s.gamesWon).toEqual({ a: 0, b: 1 });
  });
});

describe('undo', () => {
  it('removes the last point and returns prior state', () => {
    const events = [start('A'), point('A'), point('B'), point('A')];
    const s = reduce(applyUndo(events), badminton21);
    expect(s.games[0]).toEqual({ a: 1, b: 1 });
  });

  it('peels multiple points with multiple undos', () => {
    let events = [start('A'), point('A'), point('B'), point('A')];
    events = applyUndo(events);
    events = applyUndo(events);
    const s = reduce(events, badminton21);
    expect(s.games[0]).toEqual({ a: 1, b: 0 });
  });

  it('does nothing when there are no point events', () => {
    const events = [start('A')];
    expect(applyUndo(events)).toEqual(events);
  });

  it('correctly undoes a game-winning point', () => {
    const g1: SideId[] = [];
    for (let i = 0; i < 21; i++) g1.push('A');
    const events = [start('A'), ...points(g1)];
    expect(reduce(events, badminton21).gamesWon.a).toBe(1);
    const after = reduce(applyUndo(events), badminton21);
    expect(after.gamesWon.a).toBe(0);
    expect(after.games[0]).toEqual({ a: 20, b: 0 });
    expect(after.betweenGames).toBe(false);
  });
});

describe('team rename and sides swap', () => {
  it('updates team names without touching score', () => {
    const events: RacquetEvent[] = [
      start('A'),
      point('A'),
      ev('team.rename', { side: 'A', name: 'Singh' }),
      ev('team.rename', { side: 'B', name: 'Kaur' }),
    ];
    const s = reduce(events, badminton21);
    expect(s.names).toEqual({ a: 'Singh', b: 'Kaur' });
    expect(s.games[0]).toEqual({ a: 1, b: 0 });
  });

  it('toggles sidesSwapped flag', () => {
    const s = reduce([start('A'), ev('sides.swap')], badminton21);
    expect(s.sidesSwapped).toBe(true);
    const s2 = reduce(
      [start('A'), ev('sides.swap'), ev('sides.swap')],
      badminton21
    );
    expect(s2.sidesSwapped).toBe(false);
  });
});

// ─── BWF court geometry — server court flips, doubles partner rotation ────────
//
// Direct tests for the rules pasted from BWF:
//   1. Server's court alternates by their own score (even=right, odd=left).
//   2. Receiver stands diagonal to server (their right court when server's
//      right; their left court when server's left).
//   3. Service shifts to receiving team when they win.
//   4. Doubles ONLY: serving team's partners swap courts on each "won on
//      serve" point. Receiving team's partners NEVER swap on a single point;
//      whoever happens to be in the appropriate court at the moment service
//      shifts becomes the new server.

describe('badminton — server court rules (singles + doubles)', () => {
  it("server's court flips on every point won on serve (even score → right)", () => {
    let s = reduce([start('A')], badminton21);
    expect(s.serverCourt).toBe('right'); // 0-0 → right

    s = reduce([start('A'), point('A')], badminton21);
    expect(s.serverCourt).toBe('left'); // 1-0 → left (A's score odd)

    s = reduce([start('A'), point('A'), point('A')], badminton21);
    expect(s.serverCourt).toBe('right'); // 2-0 → right

    s = reduce([start('A'), point('A'), point('A'), point('A')], badminton21);
    expect(s.serverCourt).toBe('left'); // 3-0 → left
  });

  it("on service shift, new server's court is determined by THEIR score", () => {
    // 0-0: A serves from right.
    // B wins → service shifts to B. B's score is now 1 (odd) → B serves from LEFT.
    let s = reduce([start('A'), point('B')], badminton21);
    expect(s.servingSide).toBe('B');
    expect(s.serverCourt).toBe('left');

    // A then wins back. A's score is 1 (odd) → A serves from LEFT.
    s = reduce([start('A'), point('B'), point('A')], badminton21);
    expect(s.servingSide).toBe('A');
    expect(s.serverCourt).toBe('left');

    // B then wins back. B's score = 2 (even) → B serves from RIGHT.
    // Sequence: B, A, B → score 1-2, B serves with score 2 (even).
    s = reduce([start('A'), point('B'), point('A'), point('B')], badminton21);
    expect(s.servingSide).toBe('B');
    expect(s.serverCourt).toBe('right');
  });
});

describe('badminton — new game starts service from the right court', () => {
  // Regression: serverCourt was computed from the FINAL rally of the finished
  // game and never reset when the next game began. Any game won on an odd
  // score (21-19, 15-9, ...) left the new game's server displayed in the left
  // court at 0-0 — BWF Law 9.1.1 says service at an even score (0 included)
  // is from the right. The bug was invisible when the winning score happened
  // to be even (22-20), which is why it slipped through.

  /** A wins a 15-point game 15-9: 15 A-points, 9 B-points interleaved. */
  const gameTo15Odd = (): RacquetEvent[] => [
    ...points(Array<SideId>(9).fill('A')),
    ...points(Array<SideId>(9).fill('B')),
    ...points(Array<SideId>(6).fill('A')),
  ];

  it('manual game.end (Start Game 2 button) resets to the right court — 15pt, 15-9', () => {
    const s = reduce([start('A'), ...gameTo15Odd(), ev('game.end')], {
      ...badminton15,
      gamesToWin: 2,
    });
    expect(s.games).toHaveLength(2);
    expect(s.games[1]).toEqual({ a: 0, b: 0 });
    // BWF: the winner of the previous game serves first in the next.
    expect(s.servingSide).toBe('A');
    expect(s.serverCourt).toBe('right');
  });

  it('auto-start via next point also lands parity-correct — 15pt', () => {
    // Without the manual game.end, the first point of game 2 auto-creates it.
    // A scores → 1-0, A's score odd → left. (This path already self-corrected;
    // pinned so a refactor can't regress it.)
    const s = reduce([start('A'), ...gameTo15Odd(), point('A')], {
      ...badminton15,
      gamesToWin: 2,
    });
    expect(s.games).toHaveLength(2);
    expect(s.games[1]).toEqual({ a: 1, b: 0 });
    expect(s.serverCourt).toBe('left');
  });

  it('between-games state already shows the upcoming game from the right', () => {
    // The scoreboard keeps rendering during the between-games modal; the
    // meaningful server display is the NEXT game's opening state.
    const s = reduce([start('A'), ...gameTo15Odd()], {
      ...badminton15,
      gamesToWin: 2,
    });
    expect(s.betweenGames).toBe(true);
    expect(s.serverCourt).toBe('right');
  });

  it('21pt game won 21-19 (odd) resets too, and doubles slot-1 serves from right', () => {
    // 21-19: 19 A, 19 B, 2 A.
    const g1: RacquetEvent[] = [
      ...points(Array<SideId>(19).fill('A')),
      ...points(Array<SideId>(19).fill('B')),
      ...points(Array<SideId>(2).fill('A')),
    ];
    const s = reduce([start('A'), ...g1, ev('game.end')], badminton21);
    expect(s.serverCourt).toBe('right');
    // Doubles: fresh game puts slot 1 of each team in their right court, so
    // with serverCourt right, A's slot-1 player is the first server.
    expect(s.partnerOnRight).toEqual({ a: 1, b: 1 });
  });

  it('match over keeps the final rally court (audience surfaces freeze the end state)', () => {
    // A wins two straight 15-pt games; after match point there is no next game
    // to re-anchor to, so the closing state stays as played.
    const s = reduce(
      [start('A'), ...gameTo15Odd(), ev('game.end'), ...gameTo15Odd()],
      { ...badminton15, gamesToWin: 2 }
    );
    expect(s.matchOver).toBe(true);
    expect(s.serverCourt).toBe('left'); // final score 15, odd — as played
  });
});

describe('badminton doubles — partner rotation (BWF Law 8)', () => {
  it("starts with both teams' slot-1 in the right service court", () => {
    const s = reduce([start('A')], badminton21);
    expect(s.partnerOnRight).toEqual({ a: 1, b: 1 });
  });

  it('serving team swaps partners on a point won on serve; receiving team does NOT swap', () => {
    // A serves from right (0-0). A wins the rally — A's partners swap (slot 1
    // moves to left, slot 2 to right). Team B was receiving and DID NOT win,
    // so their partner positions stay put.
    const s = reduce([start('A'), point('A')], badminton21);
    expect(s.partnerOnRight.a).toBe(2); // A swapped
    expect(s.partnerOnRight.b).toBe(1); // B unchanged
    expect(s.servingSide).toBe('A');
    expect(s.serverCourt).toBe('left'); // A's score 1, odd
  });

  it("receiving team winning a point does NOT swap either team's partners", () => {
    // 0-0: A serves. B wins → service shifts to B. NEITHER team swaps.
    // Result: B is now server with score 1 (odd, so left court). A's partners
    // stay {a: 1}, B's partners stay {b: 1}.
    const s = reduce([start('A'), point('B')], badminton21);
    expect(s.partnerOnRight).toEqual({ a: 1, b: 1 });
    expect(s.servingSide).toBe('B');
    expect(s.serverCourt).toBe('left');
  });

  it('multi-point rally: only the team that wins on serve swaps', () => {
    // Sequence:
    //   0-0  A serves right; A wins   → partnerOnRight.a flips to 2 (A swaps)
    //   1-0  A serves left;  A wins   → partnerOnRight.a flips back to 1
    //   2-0  A serves right; B wins   → service shifts; NO swap
    //   2-1  B serves left;  B wins   → partnerOnRight.b flips to 2 (B swaps)
    //   2-2  B serves right; A wins   → service shifts; NO swap
    const seq = [
      start('A'),
      point('A'), // A wins on serve
      point('A'), // A wins on serve
      point('B'), // B wins on receive (service shift)
      point('B'), // B wins on serve
      point('A'), // A wins on receive (service shift)
    ];
    const s = reduce(seq, badminton21);
    expect(s.games[0]).toEqual({ a: 3, b: 2 });
    expect(s.servingSide).toBe('A'); // last winner
    // After 3 A-points: 0,1,2,3 ⇒ flipped on points 1 and 2 (won on serve),
    // not on point 3 (won as receiver). a starts at 1, flips to 2 (point 1),
    // flips back to 1 (point 2), unchanged for point 3 → a = 1.
    expect(s.partnerOnRight.a).toBe(1);
    // B started at 1, didn't flip on point 3 (won on receive), flipped to 2
    // on point 4 (won on serve), didn't flip on point 5 (won on receive) → b = 2.
    expect(s.partnerOnRight.b).toBe(2);
    // A's score is 3 (odd) → server in left court.
    expect(s.serverCourt).toBe('left');
  });

  it('partner positions reset to {a:1, b:1} at the start of a new game', () => {
    // Win game 1 with several "won on serve" points so a flips a few times.
    const game1: SideId[] = [];
    for (let i = 0; i < 21; i++) game1.push('A');
    // Just before game.end, A had been winning on serve repeatedly.
    // After the game ends and game 2 starts (auto-bootstrap on next point):
    const s2 = reduce([start('A'), ...points([...game1, 'B'])], badminton21);
    expect(s2.gamesWon.a).toBe(1);
    expect(s2.games.length).toBe(2);
    expect(s2.partnerOnRight).toEqual({ a: 1, b: 1 });
  });
});

describe('badminton doubles — partners trade places between games', () => {
  const doubles = { ...badminton21, doubles: true };
  const game = (winner: SideId) => points(Array<SideId>(21).fill(winner));
  const swap = (side: SideId) => ev('partners.swap', { side });
  const play = (events: RacquetEvent[]) =>
    reduce([start('A'), ...events], doubles);
  /** Who serves to whom: "A2→B1". */
  const serve = (...events: RacquetEvent[]) => {
    const s = play(events);
    const receiving = s.servingSide === 'A' ? 'B' : 'A';
    return `${s.servingSide}${s.serverSlot}→${receiving}${s.receiverSlot}`;
  };
  const game2 = [...game('A'), ev('game.end')];

  it('the other partner serves or receives first, and play goes on from there', () => {
    expect(serve(...game2)).toBe('A1→B1');
    expect(serve(...game2, swap('A'))).toBe('A2→B1');
    expect(serve(...game2, swap('B'))).toBe('A1→B2');
    expect(serve(...game2, swap('A'), swap('A'))).toBe('A1→B1');
    expect(serve(...game2, swap('A'), point('A'))).toBe('A2→B2');
    expect(serve(...game2, swap('A'), point('A'), point('B'))).toBe('B2→A2');
  });

  it('before the first rally of game 1 as well, as after a reset', () => {
    const zero = { games: [{ a: 0, b: 0 }], gamesWon: { a: 0, b: 0 } };
    const reset = [point('A'), ev('score.correct', zero)];
    expect(serve(...reset, swap('A'))).toBe('A2→B1');
    expect(serve(...reset, swap('A'), ...game2)).toBe('A2→B1');
  });

  it('they start the game after it that way too, and this one played again', () => {
    const swapped = [...game2, swap('A')];
    expect(serve(...swapped, ...game('B'), ev('game.end'))).toBe('B1→A2');
    const reset = ev('score.correct', {
      games: [
        { a: 21, b: 0 },
        { a: 0, b: 0 },
      ],
      gamesWon: { a: 1, b: 0 },
    });
    expect(serve(...swapped, point('A'), reset)).toBe('A2→B1');
  });

  it('is a step of its own to undo, before the start of its game', () => {
    const log = [start('A'), ...game2, swap('A')];
    const undone = applyUndo(log);
    expect(undone).toEqual(log.slice(0, -1));
    expect(applyUndo(undone)).toEqual(log.slice(0, -2));
  });

  it.each([
    ['tennis-official', 24],
    ['table-tennis', 11],
  ] as const)('is ignored in %s', (preset, rallies) => {
    const config = { ...getPreset(preset).config, doubles: true };
    const won = points(Array<SideId>(rallies).fill('A'));
    const log = [start('A'), ...won, ev('game.end')];
    expect(reduce(log, config).games).toHaveLength(2);
    expect(reduce([...log, swap('A')], config)).toEqual(reduce(log, config));
  });

  it.each([
    ['between games', game('A')],
    ['once the game is under way', [...game2, point('A')]],
    ['after the match', [...game2, ev('walkover', { winner: 'A' })]],
  ])('is ignored %s', (_, events) => {
    expect(play([...events, swap('A')])).toEqual(play(events));
  });
});

describe('penalty cards (BWF Law 16)', () => {
  it('yellow card increments count without changing score', () => {
    const s = reduce(
      [start('A'), point('A'), ev('penalty', { side: 'A', card: 'yellow' })],
      badminton21
    );
    expect(s.cards.a.yellow).toBe(1);
    expect(s.games[0]).toEqual({ a: 1, b: 0 });
  });

  it('red card awards a point to the opponent', () => {
    const s = reduce(
      [start('A'), ev('penalty', { side: 'A', card: 'red' })],
      badminton21
    );
    expect(s.cards.a.red).toBe(1);
    expect(s.games[0]).toEqual({ a: 0, b: 1 });
    expect(s.servingSide).toBe('B');
  });

  it('red card at game point ends the game', () => {
    const points20toA: SideId[] = [];
    for (let i = 0; i < 20; i++) points20toA.push('B');
    // B is at 20-0; a red card on A gives B the 21st point and ends the game.
    const s = reduce(
      [
        start('A'),
        ...points(points20toA),
        ev('penalty', { side: 'A', card: 'red' }),
      ],
      badminton21
    );
    expect(s.gamesWon.b).toBe(1);
    expect(s.betweenGames).toBe(true);
  });

  it('black card ends match with opponent as winner', () => {
    const s = reduce(
      [start('A'), point('A'), ev('penalty', { side: 'A', card: 'black' })],
      badminton21
    );
    expect(s.matchOver).toBe(true);
    expect(s.winner).toBe('B');
    expect(s.endReason).toBe('default');
    expect(s.cards.a.black).toBe(1);
  });
});

describe('badminton — undo round-trips partnerOnRight + serverCourt', () => {
  it("undoing a 'won on serve' point reverts the partner swap", () => {
    const before = reduce([start('A')], badminton21);
    const after = reduce([start('A'), point('A')], badminton21);
    expect(after.partnerOnRight.a).toBe(2);
    const undone = reduce(applyUndo([start('A'), point('A')]), badminton21);
    expect(undone.partnerOnRight.a).toBe(before.partnerOnRight.a); // back to 1
    expect(undone.serverCourt).toBe(before.serverCourt); // back to right
    expect(undone.servingSide).toBe(before.servingSide); // still A
  });
});
