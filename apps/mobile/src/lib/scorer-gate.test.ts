import { describe, expect, it } from 'vitest';
import { type ScorerGateInput, scorerGate } from './scorer-gate';

const free: ScorerGateInput = {
  status: 'ready',
  canScore: true,
  activeDeviceId: null,
  isActive: true,
};
const blocked = { canWrite: false, canSeed: false, shouldClaim: false };

describe('scorerGate', () => {
  it('scores, seeds and claims a free slot', () => {
    expect(scorerGate(free)).toEqual({
      mode: 'score',
      canWrite: true,
      canSeed: true,
      shouldClaim: true,
    });
  });

  it('scores without re-claiming a slot this device holds', () => {
    expect(scorerGate({ ...free, activeDeviceId: 'me' })).toEqual({
      mode: 'score',
      canWrite: true,
      canSeed: true,
      shouldClaim: false,
    });
  });

  it('offers a take-over while another device holds the slot', () => {
    expect(
      scorerGate({ ...free, activeDeviceId: 'other', isActive: false })
    ).toEqual({ mode: 'take-over', ...blocked });
  });

  it('is view-only without write access, even with the slot free', () => {
    expect(scorerGate({ ...free, canScore: false })).toEqual({
      mode: 'view-only',
      ...blocked,
    });
    expect(
      scorerGate({
        ...free,
        canScore: false,
        activeDeviceId: 'other',
        isActive: false,
      }).mode
    ).toBe('view-only');
  });

  it('never writes to a missing or still-loading match', () => {
    // Both read as canScore: true (missing row = anonymous-open).
    for (const status of ['loading', 'missing'] as const) {
      expect(scorerGate({ ...free, status })).toEqual({
        mode: 'unavailable',
        ...blocked,
      });
    }
  });

  it('keeps scoring offline after a failed fetch, without seeding or claiming', () => {
    expect(scorerGate({ ...free, status: 'error' })).toEqual({
      mode: 'score',
      canWrite: true,
      canSeed: false,
      shouldClaim: false,
    });
  });
});
