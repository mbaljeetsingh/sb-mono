import type { Listener, ReadableStore } from '../types';

/** Minimal snapshot holder: `set` swaps the snapshot and notifies, `update`
 *  derives the next one. Callers own structural sharing — pass the same object
 *  back to signal "no change" and listeners are not called. */
export interface Observable<T> extends ReadableStore<T> {
  set(next: T): void;
  update(fn: (current: T) => T): void;
}

export const createObservable = <T>(initial: T): Observable<T> => {
  let snapshot = initial;
  const listeners = new Set<Listener>();
  const set = (next: T) => {
    if (Object.is(next, snapshot)) return;
    snapshot = next;
    // A copy: a listener may unsubscribe while we notify.
    // oxlint-disable-next-line unicorn/no-useless-spread
    for (const listener of [...listeners]) listener();
  };
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set,
    update: (fn) => set(fn(snapshot)),
  };
};
