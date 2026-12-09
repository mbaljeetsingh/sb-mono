import { describe, expect, it } from 'vite-plus/test';
import { cardsShown } from './penalty-cards';

describe('cardsShown', () => {
  it('is empty until a side is carded', () => {
    expect(cardsShown({ yellow: 0, red: 0, black: 0 })).toEqual([]);
  });

  it('lists one per card, mildest first', () => {
    expect(cardsShown({ black: 1, red: 2, yellow: 1 })).toEqual([
      'yellow',
      'red',
      'red',
      'black',
    ]);
  });
});
