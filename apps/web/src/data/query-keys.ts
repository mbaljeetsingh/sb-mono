// Every TanStack Query key in the app, so invalidations can't drift from the
// queries they target. Live match data is not here: it comes from @sb/sync.

const matches = ['matches'] as const;

export const queryKeys = {
  matches: {
    all: matches,
    /** Most recent match: owned when signed in, scored on this device when not. */
    recent: (userId: string | null) =>
      [...matches, 'recent', userId ?? 'device'] as const,
  },
} as const;
