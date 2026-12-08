import { useCallback, useSyncExternalStore } from 'react';
import type { Lifecycle, Registry } from '../registry';
import type { ReadableStore } from '../types';

/**
 * Subscribe to the shared instance for `key` in `registry`. The instance is
 * acquired (started) on subscribe and released on unsubscribe, so every
 * component on the same key shares one instance and one channel. A null key
 * yields `idle` (which must be a stable constant).
 */
export function useSharedStore<S, T extends Lifecycle & ReadableStore<S>>(
  registry: Registry<T>,
  key: string | null | undefined,
  idle: S
): S {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!key) return () => {};
      const { instance, release } = registry.acquire(key);
      const unsubscribe = instance.subscribe(onChange);
      return () => {
        unsubscribe();
        release();
      };
    },
    [registry, key]
  );
  const getSnapshot = useCallback(
    () => (key ? registry.get(key).getSnapshot() : idle),
    [registry, key, idle]
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
