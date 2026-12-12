import { describe, expect, it } from 'vite-plus/test';
import {
  activePlayers,
  addPlayers,
  cleanPlayerName,
  type ClubPlayer,
  findPlayer,
  latestPlayed,
  parseNameList,
  pickerPlayers,
  readClubPlayers,
  removePlayer,
  renamePlayer,
  activePlayerNamed,
  suggestPlayerName,
} from './club-players';

const ids = () => {
  let n = 0;
  return () => `p${++n}`;
};

describe('parseNameList', () => {
  it('reads a pasted WhatsApp list', () => {
    expect(
      parseNameList('1. Raj\n2) Amit\n- Simran\n• Karan, Preet\n\n  raj  ')
    ).toEqual(['Raj', 'Amit', 'Simran', 'Karan', 'Preet']);
  });

  it('keeps names that start with a number word', () => {
    expect(parseNameList('Raj 2')).toEqual(['Raj 2']);
  });
});

describe('the player list', () => {
  it('adds new names once, with ids', () => {
    const players = addPlayers([], ['Raj', 'Amit', 'raj '], ids());
    expect(players).toEqual([
      { id: 'p1', name: 'Raj' },
      { id: 'p2', name: 'Amit' },
    ]);
  });

  it('brings a removed player back with their id', () => {
    const removed = removePlayer(
      [
        { id: 'p1', name: 'Raj' },
        { id: 'p2', name: 'Amit' },
      ],
      'p1'
    );
    expect(activePlayers(removed).map((p) => p.name)).toEqual(['Amit']);
    expect(findPlayer(removed, 'raj')).toBeUndefined();
    expect(addPlayers(removed, ['RAJ'], ids())).toEqual([
      { id: 'p1', name: 'RAJ' },
      { id: 'p2', name: 'Amit' },
    ]);
  });

  it('renames, but not onto another player', () => {
    const players: ClubPlayer[] = [
      { id: 'p1', name: 'Raj' },
      { id: 'p2', name: 'Amit' },
    ];
    expect(renamePlayer(players, 'p1', 'Raj S')[0]!.name).toBe('Raj S');
    expect(renamePlayer(players, 'p1', 'amit')).toEqual(players);
    expect(renamePlayer(players, 'p1', '  ')).toEqual(players);
  });

  it('reads only well-formed entries', () => {
    expect(
      readClubPlayers([
        { id: 'p1', name: 'Raj' },
        { id: 'p2', name: 'Amit', isRemoved: true },
        { id: 3, name: 'x' },
        { id: 'p4', name: ' ' },
        'Simran',
      ])
    ).toEqual([
      { id: 'p1', name: 'Raj' },
      { id: 'p2', name: 'Amit', isRemoved: true },
    ]);
    expect(readClubPlayers({})).toEqual([]);
  });
});

describe('cleanPlayerName', () => {
  it('keeps names the way the list stores them', () => {
    const long = 'Gurpreet Singh Sandhu from the Thursday group';
    const kept = cleanPlayerName(long);
    expect(kept).toBe('Gurpreet Singh Sandhu from the Thursday');
    // A name typed long on setup finds the player the list added for it.
    const players = addPlayers([], [long], ids());
    expect(findPlayer(players, cleanPlayerName(long))?.name).toBe(kept);
    expect(cleanPlayerName('  Raj   Kumar ')).toBe('Raj Kumar');
  });
});

describe('pickerPlayers', () => {
  const players: ClubPlayer[] = [
    { id: 'p1', name: 'Amit' },
    { id: 'p2', name: 'Karan' },
    { id: 'p3', name: 'Raj' },
    { id: 'p4', name: 'Simran' },
    { id: 'p5', name: 'Neha', isRemoved: true },
    { id: 'p6', name: 'Zoya' },
  ];
  const names = (list: ClubPlayer[]) => list.map((p) => p.name);
  const played = (at: string, slots: Record<string, string>) => ({
    ended_at: at,
    updated_at: at,
    slots,
  });

  it('puts the latest match’s players first, then A to Z', () => {
    const matches = [
      played('2026-12-10T18:00:00Z', { a1: 'p2', b1: 'p1' }),
      played('2026-12-11T18:00:00Z', { a1: 'p4', b1: 'p3' }),
      // A removed player's old match doesn't bring them back.
      played('2026-12-11T19:00:00Z', { a1: 'p5', b1: 'p3' }),
    ];
    expect(names(pickerPlayers(players, matches))).toEqual([
      'Raj',
      'Simran',
      'Karan',
      'Amit',
      'Zoya',
    ]);
  });

  it('goes by when a game was played, not when it was saved', () => {
    const matches = [
      played('2026-12-11T18:00:00Z', { a1: 'p4', b1: 'p3' }),
      // Added today to Thursday's pairing: still Thursday's.
      {
        ...played('2026-12-10T18:00:00Z', { a1: 'p2', b1: 'p1' }),
        updated_at: '2026-12-12T09:00:00Z',
      },
    ];
    expect(names(pickerPlayers(players, matches)).slice(0, 2)).toEqual([
      'Simran',
      'Raj',
    ]);
    expect(latestPlayed(matches)?.slots).toEqual({ a1: 'p4', b1: 'p3' });
  });

  it('counts a match still on as played at its last change', () => {
    const matches = [
      played('2026-12-11T18:00:00Z', { a1: 'p4', b1: 'p3' }),
      {
        ended_at: null,
        updated_at: '2026-12-12T09:00:00Z',
        slots: { a1: 'p2' },
      },
    ];
    expect(latestPlayed(matches)?.slots).toEqual({ a1: 'p2' });
  });

  it('is A to Z before anyone has played', () => {
    expect(names(pickerPlayers(players, []))).toEqual([
      'Amit',
      'Karan',
      'Raj',
      'Simran',
      'Zoya',
    ]);
  });
});

describe('suggestPlayerName', () => {
  it("uses the account's name first", () => {
    expect(suggestPlayerName('  Simran   K ', 'x@example.com')).toBe(
      'Simran K'
    );
  });
  it('makes words from the start of the email', () => {
    expect(suggestPlayerName(null, 'raj.singh82@gmail.com')).toBe('Raj Singh');
    expect(suggestPlayerName('', 'NEHA_k@example.com')).toBe('Neha K');
  });
  it('is empty with nothing to go on', () => {
    expect(suggestPlayerName(null, '1234@example.com')).toBe('');
    expect(suggestPlayerName(undefined, undefined)).toBe('');
  });
});

describe('activePlayerNamed', () => {
  const players = [
    { id: 'p_1', name: 'Raj' },
    { id: 'p_2', name: 'Old', isRemoved: true },
  ];
  it('finds an active name in any case and spacing', () => {
    expect(activePlayerNamed(players, ' raj ')?.id).toBe('p_1');
  });
  it('skips removed names', () => {
    expect(activePlayerNamed(players, 'Old')).toBeUndefined();
  });
});
