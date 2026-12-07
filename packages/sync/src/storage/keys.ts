// Every key @sb/sync writes to the KeyValueStore. One place, so nothing
// else invents a prefix.

const EVENTS = 'sb:events:';
const TOMBSTONES = 'sb:tombstones:';
// Local event ids seen on the server (fetch, push, realtime INSERT). Lets a
// reopened device tell an event undone elsewhere (confirmed, now missing)
// from one it never managed to push (never confirmed).
const CONFIRMED = 'sb:confirmed:';
// Set only when THIS device authored an event (append) or created the match.
// Passive surfaces (venue TV, scoreboard, overlay) fill sb:events via realtime
// but never set it, so the anonymous /matches list and claim-on-sign-in only
// see matches this device actually scored.
const SCORED = 'sb:scored:';

export const storageKeys = {
  events: (matchId: string) => `${EVENTS}${matchId}`,
  tombstones: (matchId: string) => `${TOMBSTONES}${matchId}`,
  confirmed: (matchId: string) => `${CONFIRMED}${matchId}`,
  scored: (matchId: string) => `${SCORED}${matchId}`,
} as const;

/** Match ids for every key with the given prefix. */
export const idsWithPrefix = (keys: string[], prefix: string): string[] =>
  keys.filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));

export const SCORED_PREFIX = SCORED;
