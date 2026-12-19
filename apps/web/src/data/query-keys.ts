// Every TanStack Query key in the app, so invalidations can't drift from the
// queries they target. Live match data is not here: it comes from @sb/sync.

const matches = ['matches'] as const;
const dynamicUrls = ['dynamic-urls'] as const;
const profile = ['profile'] as const;
const render = ['render'] as const;
const clubs = ['clubs'] as const;

export const queryKeys = {
  matches: {
    all: matches,
    /** Most recent match: this device's or, signed in, the account's. */
    recent: (userId: string | null) =>
      [...matches, 'recent', userId ?? 'device'] as const,
    /** The history list (`/history`): the account's matches, paged, with
     *  those of the clubs it is a member of (their ids, joined). */
    owned: (userId: string, scope: string = 'all', clubIds = '') =>
      [...matches, 'owned', userId, scope, clubIds] as const,
    /** The history list in every scope: a new match refreshes them all. */
    ownedAll: (userId: string) => [...matches, 'owned', userId] as const,
    /** The history list: the still-unowned matches scored on this device. */
    device: () => [...matches, 'device'] as const,
    /** Status + scoreline for one page of the history list, or a club's
     *  matches. `ended` marks which have ended, so ending one re-reads. */
    summaries: (matchIds: readonly string[], ended = '') =>
      [...matches, 'summaries', ...matchIds, ended] as const,
  },
  /** The signed-in user's dynamic overlay URLs. */
  dynamicUrls: {
    all: dynamicUrls,
    list: (userId: string) => [...dynamicUrls, userId] as const,
  },
  profile: {
    all: profile,
  },
  clubs: {
    all: clubs,
    /** The signed-in owner's clubs. */
    mine: (userId: string) => [...clubs, 'mine', userId] as const,
    /** The clubs the signed-in account owns or is an admin of. */
    run: (userId: string) => [...clubs, 'run', userId] as const,
    /** One club, as anyone with its link reads it. */
    detail: (clubId: string) => [...clubs, 'detail', clubId] as const,
    /** The club's matches, newest first. */
    matches: (clubId: string) => [...clubs, 'matches', clubId] as const,
    /** The club's latest match: setup starts with its players. */
    latest: (clubId: string) => [...clubs, 'latest', clubId] as const,
    /** The club's names linked to accounts, as `userId` sees them. */
    links: (clubId: string, userId: string | null) =>
      [...clubs, 'links', clubId, userId ?? 'anon'] as const,
    /** Every account's view of the club's linked names. */
    linksAll: (clubId: string) => [...clubs, 'links', clubId] as const,
    /** The owner's join key. */
    joinKey: (clubId: string) => [...clubs, 'join-key', clubId] as const,
    /** Whether a join link still works. */
    joinCheck: (clubId: string, key: string) =>
      [...clubs, 'join-check', clubId, key] as const,
    /** The clubs an account linked a name in. */
    memberships: (userId: string) => [...clubs, 'memberships', userId] as const,
  },
  render: {
    all: render,
    /** A match's event log as loaded for replay (tombstone-filtered, one-shot). */
    replayEvents: (matchId: string) =>
      [...render, 'replay-events', matchId] as const,
  },
  device: {
    /** Whether this device created or scored a match (`sb:scored`, IDB). */
    scoredHere: (matchId: string) =>
      ['device', 'scored-here', matchId] as const,
    /** The matches started offline that wait on this device (IDB). */
    queuedMatches: () => ['device', 'queued-matches'] as const,
    /** Those of one club, for its page. Under the key above, so one
     *  invalidation reads both again. */
    clubQueuedMatches: (clubId: string) =>
      ['device', 'queued-matches', clubId] as const,
  },
  newMatch: {
    /** A finished match's settings, prefilling /?rematch=. */
    rematch: (matchId: string) => ['new-match', 'rematch', matchId] as const,
  },
} as const;
