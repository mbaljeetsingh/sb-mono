import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

// The web's defaults. A phone has no window focus, so coming back to the app
// counts as focus: stale queries refetch as they would on a returning tab.
focusManager.setEventListener((setFocused) => {
  const subscription = AppState.addEventListener('change', (state) =>
    setFocused(state === 'active')
  );
  return () => subscription.remove();
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});
