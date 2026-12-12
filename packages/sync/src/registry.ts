// Share one instance per key between every consumer, ref counted.
//
// `get` creates lazily without starting anything, so a render can read a
// snapshot before subscribing. `acquire` starts the instance on first use and
// returns a release; when the last consumer releases, disposal is deferred by
// `lingerMs` and cancelled by a re-acquire — React StrictMode's
// unsubscribe/resubscribe and a route change between two screens of the same
// match keep the same log, channel and `loaded` state instead of tearing
// them down and starting over.

export interface Lifecycle {
  start(): void;
  dispose(): void;
}

export interface Registry<T extends Lifecycle> {
  /** The live instance for `key`, created (not started) if needed. */
  get(key: string): T;
  /** The live instance for `key`, if there is one; never creates it. */
  peek(key: string): T | undefined;
  /** Start (if needed) and hold `key`'s instance until the returned release. */
  acquire(key: string): { instance: T; release: () => void };
  /** Instances currently alive, for diagnostics and tests. */
  size(): number;
  /** Dispose everything immediately. */
  clear(): void;
}

export const createRegistry = <T extends Lifecycle>(
  create: (key: string) => T,
  { lingerMs = 0 }: { lingerMs?: number } = {}
): Registry<T> => {
  type Entry = {
    instance: T;
    refs: number;
    timer: ReturnType<typeof setTimeout> | null;
  };
  const entries = new Map<string, Entry>();

  const entry = (key: string): Entry => {
    let e = entries.get(key);
    if (!e) {
      e = { instance: create(key), refs: 0, timer: null };
      entries.set(key, e);
    }
    return e;
  };

  const drop = (key: string, e: Entry) => {
    if (entries.get(key) !== e) return;
    entries.delete(key);
    e.instance.dispose();
  };

  return {
    get: (key) => entry(key).instance,
    peek: (key) => entries.get(key)?.instance,
    acquire(key) {
      const e = entry(key);
      if (e.timer) {
        clearTimeout(e.timer);
        e.timer = null;
      }
      e.refs++;
      e.instance.start();
      let released = false;
      return {
        instance: e.instance,
        release() {
          if (released) return;
          released = true;
          e.refs--;
          if (e.refs > 0) return;
          e.timer = setTimeout(() => {
            e.timer = null;
            if (e.refs === 0) drop(key, e);
          }, lingerMs);
        },
      };
    },
    size: () => entries.size,
    clear() {
      // A copy: drop() deletes from the map we're walking.
      // oxlint-disable-next-line unicorn/no-useless-spread
      for (const [key, e] of [...entries]) {
        if (e.timer) clearTimeout(e.timer);
        drop(key, e);
      }
    },
  };
};
