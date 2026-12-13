import { QueryClient } from '@tanstack/react-query';
import { PERSIST_MAX_AGE_MS } from './query-persist';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // As long as the device keeps a copy (query-persist): a query
      // dropped from memory sooner would be dropped from the copy too.
      gcTime: PERSIST_MAX_AGE_MS,
      retry: 1,
    },
  },
});
