import { describe, expect, it } from 'vite-plus/test';
import { themeMetaOf } from './theme-meta';

const meta = {
  isDoubles: false,
  teamNames: { a: '', b: '' },
  players: { a1: '', a2: '', b1: '', b2: '' },
  eventName: '',
  round: '',
  category: '',
  courtLabel: '',
};

describe('themeMetaOf', () => {
  it('upper-cases the event name and trims the labels', () => {
    expect(
      themeMetaOf({
        ...meta,
        eventName: ' club open ',
        round: ' QF',
        category: 'MS ',
        courtLabel: ' Court 3 ',
      })
    ).toEqual({
      sportLabel: 'CLUB OPEN',
      courtLabel: 'Court 3',
      round: 'QF',
      category: 'MS',
    });
  });

  it('leaves blanks out', () => {
    expect(themeMetaOf({ ...meta, round: '  ' })).toEqual({
      sportLabel: undefined,
      courtLabel: null,
      round: null,
      category: null,
    });
  });
});
