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
// The owner key create_match hands the creating device. It scores, edits and
// deletes the match, and mints the scorer key for the hand-over QR; it never
// leaves the device. Lose it (and not signed in) and the match is read-only.
const OWNER_KEY = 'sb:owner-key:';
// The last `matches` row this device saw. The event log keeps the points
// offline; this keeps the names, format and theme, so a reload without a
// connection doesn't fall back to "Team A / Team B".
const MATCH_ROW = 'sb:match-row:';
// The row of a match started here without a connection, waiting for
// create_match. Its events wait with it: the server takes none before it.
const PENDING_CREATE = 'sb:pending-create:';
// Edits to a match's row (names, format, look) the server hasn't taken yet:
// one value per column, the latest. Sent when the device is back online.
const PENDING_UPDATE = 'sb:pending-update:';

export const storageKeys = {
  events: (matchId: string) => `${EVENTS}${matchId}`,
  tombstones: (matchId: string) => `${TOMBSTONES}${matchId}`,
  confirmed: (matchId: string) => `${CONFIRMED}${matchId}`,
  scored: (matchId: string) => `${SCORED}${matchId}`,
  ownerKey: (matchId: string) => `${OWNER_KEY}${matchId}`,
  matchRow: (matchId: string) => `${MATCH_ROW}${matchId}`,
  pendingCreate: (matchId: string) => `${PENDING_CREATE}${matchId}`,
  pendingUpdate: (matchId: string) => `${PENDING_UPDATE}${matchId}`,
} as const;

/** Match ids for every key with the given prefix. */
export const idsWithPrefix = (keys: string[], prefix: string): string[] =>
  keys.filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));

export const SCORED_PREFIX = SCORED;
export const PENDING_CREATE_PREFIX = PENDING_CREATE;
export const PENDING_UPDATE_PREFIX = PENDING_UPDATE;
