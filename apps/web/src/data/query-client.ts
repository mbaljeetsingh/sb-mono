import { QueryClient } from '@tanstack/react-query';
import { keptKeyPrefixes, PERSIST_MAX_AGE_MS } from './query-persist';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

// The queries kept on the device (query-persist) stay in memory as long as
// their copy is kept: one dropped from memory sooner would be dropped from
// the copy too. Every other query keeps the default five minutes, so a
// one-shot read (the render page's event log) is read again on a later visit.
for (const queryKey of keptKeyPrefixes()) {
  queryClient.setQueryDefaults(queryKey, { gcTime: PERSIST_MAX_AGE_MS });
}

/** Nothing loaded and nothing on the way: the device is offline and holds
 *  no copy of this. Such a query stays pending until it's back online, so a
 *  screen that shows a spinner while pending must check this first. */
export const isOfflineUnloaded = (query: {
  isPending: boolean;
  fetchStatus: 'fetching' | 'paused' | 'idle';
}): boolean => query.isPending && query.fetchStatus === 'paused';
