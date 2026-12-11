import { describe, expect, it } from 'vite-plus/test';
import {
  activePlayers,
  addPlayers,
  cleanPlayerName,
  type ClubPlayer,
  findPlayer,
  parseNameList,
  readClubPlayers,
  removePlayer,
  renamePlayer,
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
