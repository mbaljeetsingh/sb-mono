// Every TanStack Query key in the app, so invalidations can't drift from the
// queries they target. Live match data is not here: it comes from @sb/sync.

const matches = ['matches'] as const;

export const queryKeys = {
  matches: {
    all: matches,
    /** The account's own matches, paged (history, signed in). */
    owned: (userId: string) => [...matches, 'owned', userId] as const,
    /** The still-unowned matches scored on this device (history). */
    device: () => [...matches, 'device'] as const,
    /** Status + scoreline for one batch of history rows. */
    summaries: (matchIds: readonly string[]) =>
      [...matches, 'summaries', ...matchIds] as const,
  },
} as const;
