// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { PlatformProvider } from './platform';
import { createFakePlatform } from './testing';
import { useControlActions } from './use-control-actions';
import type { ControlMatch } from './use-control-match';
import { useControlPrefs } from './use-control-prefs';

// A scorer's view of a match in play, with only what the actions read.
function fakeControl({ canScore = true, isActive = true } = {}) {
  const append = vi.fn();
  const replace = vi.fn();
  const control = {
    row: {
      access: { canScore },
      scorer: { isActive },
      meta: { isDoubles: false, players: {}, teamNames: {} },
      claimScoring: vi.fn(async () => true),
      updateMeta: vi.fn(async () => undefined),
    },
    match: {
      state: {
        matchOver: false,
        betweenGames: false,
        timeout: null,
        suspended: false,
        sidesSwapped: false,
        games: [{ a: 3, b: 2 }],
        gamesWon: { a: 0, b: 0 },
      },
      events: [{ type: 'match.start', serverSide: 'A' }, { type: 'point' }],
      config: { scoring: 'rally' },
      append,
      replace,
    },
  } as unknown as ControlMatch;
  return { control, append, replace };
}

function setup(options?: { canScore?: boolean; isActive?: boolean }) {
  const fake = createFakePlatform();
  const { control, append } = fakeControl(options);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PlatformProvider platform={fake.platform}>{children}</PlatformProvider>
  );
  const hook = renderHook(
    () => {
      const prefs = useControlPrefs('m1');
      return { prefs, act: useControlActions(control, prefs) };
    },
    { wrapper }
  );
  return { ...fake, append, hook };
}

describe('useControlActions', () => {
  it('logs a point with a light buzz', () => {
    const { hook, append, haptics } = setup();
    act(() => hook.result.current.act.tap('A'));
    expect(append).toHaveBeenCalledWith({ type: 'point', side: 'A' });
    expect(haptics).toEqual(['point']);
  });

  it('refuses a write while another device scores, and says why', () => {
    const { hook, append, toasts } = setup({ isActive: false });
    act(() => hook.result.current.act.tap('A'));
    expect(append).not.toHaveBeenCalled();
    expect(toasts[0]?.kind).toBe('info');
  });

  it('gives corrections the firmer buzz', () => {
    const { hook, haptics } = setup();
    act(() =>
      hook.result.current.act.correctScore([{ a: 1, b: 1 }], { a: 0, b: 0 })
    );
    expect(haptics).toEqual(['undo']);
  });

  it("turns a view-only device's court on each tap, even two in a row", () => {
    const { hook, append } = setup({ canScore: false });
    act(() => {
      hook.result.current.act.swapEnds();
      hook.result.current.act.swapEnds();
    });
    expect(hook.result.current.prefs.sidesSwapped).toBe(false);
    act(() => hook.result.current.act.swapEnds());
    expect(hook.result.current.prefs.sidesSwapped).toBe(true);
    expect(append).not.toHaveBeenCalled();
  });

  it('logs a change of ends on a scoring device', () => {
    const { hook, append } = setup();
    act(() => hook.result.current.act.swapEnds());
    expect(append).toHaveBeenCalledWith({ type: 'sides.swap' });
  });
});
