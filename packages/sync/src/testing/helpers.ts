import { vi } from 'vite-plus/test';

/** Let queued promises, realtime echoes and store writes run. */
export const settle = async (rounds = 5) => {
  for (let i = 0; i < rounds; i++) {
    if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(0);
    else await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

/** A connectivity source tests can flip. */
export const createTestConnectivity = (initial = true) => {
  let online = initial;
  const listeners = new Set<(isOnline: boolean) => void>();
  return {
    isOnline: () => online,
    subscribe(listener: (isOnline: boolean) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(next: boolean) {
      online = next;
      for (const l of listeners) l(next);
    },
  };
};

let seq = 0;
/** Deterministic, sortable ids: e-000001, e-000002… */
export const sequentialIds =
  (prefix = 'e') =>
  () =>
    `${prefix}-${String(++seq).padStart(6, '0')}`;
