import { describe, expect, it } from 'vite-plus/test';
import { metaDraft, metaFromDraft } from './meta-draft';

const draft = {
  teamA: 'Lee',
  teamB: 'Axelsen',
  a1: 'Ana',
  a2: 'Bea',
  b1: 'Cy',
  b2: 'Di',
  eventName: 'Open',
  round: 'Final',
  category: 'MS',
  courtLabel: '1',
};

describe('meta draft', () => {
  it('rebuilds team names from the players in doubles', () => {
    expect(metaFromDraft(draft, true)).toMatchObject({
      teamNames: { a: 'Ana / Bea', b: 'Cy / Di' },
      players: { a1: 'Ana', a2: 'Bea', b1: 'Cy', b2: 'Di' },
    });
  });

  it('takes the names as typed in singles, partners empty', () => {
    expect(metaFromDraft(draft, false)).toMatchObject({
      teamNames: { a: 'Lee', b: 'Axelsen' },
      players: { a1: 'Lee', a2: '', b1: 'Axelsen', b2: '' },
      eventName: 'Open',
      courtLabel: '1',
    });
  });

  it('round-trips the row', () => {
    const meta = {
      teamNames: { a: 'Lee', b: 'Axelsen' },
      players: { a1: 'Lee', a2: '', b1: 'Axelsen', b2: '' },
      eventName: 'Open',
      round: 'Final',
      category: 'MS',
      courtLabel: '1',
    };
    expect(metaFromDraft(metaDraft(meta as never), false)).toEqual(meta);
  });
});
