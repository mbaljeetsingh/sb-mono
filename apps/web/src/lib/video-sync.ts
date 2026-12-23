// Video ↔ event-log sync for a match's video (features/video). One anchor per
// game maps "this video moment" to "this point's ts", because a recording that
// skips the breaks can't share one offset.
// Games are segmented by `game.end`, the same rule as snapshot-plan.ts.

export type Anchor = { videoMs: number; eventTs: number };

/** By the game's place in the match. Null is a game that isn't in the video;
 *  one that's missing hasn't been asked about. */
export type AnchorMap = Readonly<Record<number, Anchor | null>>;
/** `sb:render-anchors:{matchId}`: anchors per file fingerprint (name|size). */
export type StoredAnchors = Record<string, AnchorMap>;

type LogEvent = { ts: number; type: string };

type NamedFile = Pick<File, 'name' | 'size'>;

export const fileFingerprint = (file: NamedFile): string =>
  `${file.name}|${file.size}`;

/** Cameras that cut a recording into files of a set size write whole blocks.
 *  Any other video has a size of its own. */
const hasOwnSize = ({ size }: NamedFile) => size % 65_536 !== 0;

/** Which of the files a match was lined up with (by fingerprint) this one is:
 *  it can have been renamed since. */
export const knownFingerprint = (
  file: NamedFile,
  linedUp: readonly string[]
): string | undefined => {
  const own = fileFingerprint(file);
  if (linedUp.includes(own)) return own;
  return hasOwnSize(file)
    ? linedUp.findLast((fingerprint) => fingerprint.endsWith(`|${file.size}`))
    : undefined;
};

/** Is the file named for the match, by the id in its link? */
export const isNamedFor = (matchId: string, { name }: NamedFile): boolean =>
  name.toUpperCase().includes(matchId.toUpperCase());

/** What the names of the videos saved of it start with: its own, without the
 *  match's id, or a clip would pass for the match's video. */
export const savedNameStart = (matchId: string, { name }: NamedFile): string =>
  name
    .replace(/\.[^.]+$/, '')
    .replace(new RegExp(`^${matchId}[\\s_-]*|[\\s_-]*${matchId}`, 'gi'), '') ||
  'match';

const isAnchor = (value: unknown): value is Anchor =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Anchor).videoMs === 'number' &&
  typeof (value as Anchor).eventTs === 'number';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const isStoredAnchors = (value: unknown): value is StoredAnchors =>
  isRecord(value) &&
  Object.values(value).every(
    (map) =>
      isRecord(map) &&
      Object.values(map).every((anchor) => anchor === null || isAnchor(anchor))
  );

/** With a game lined up in a file, which goes last: it's the latest. */
export const withAnchor = (
  stored: StoredAnchors,
  file: string,
  game: number,
  anchor: Anchor | null
): StoredAnchors => {
  const { [file]: before, ...others } = stored;
  return { ...others, [file]: { ...before, [game]: anchor } };
};

/** The games that are lined up, in the order played. */
const linedUp = (anchors: AnchorMap): { index: number; anchor: Anchor }[] =>
  Object.entries(anchors).flatMap(([index, anchor]) =>
    anchor ? [{ index: Number(index), anchor }] : []
  );

/** When the match was played, by its points: the court is opened before, and
 *  the score can be corrected long after. By min/max, not first/last: ids are
 *  ULIDs and a skewed device clock can make id order disagree with ts order. */
export const matchWindow = (
  events: readonly LogEvent[]
): { startMs: number; endMs: number } | null => {
  const times = events.flatMap(({ type, ts }) => (type === 'point' ? ts : []));
  if (times.length === 0) return null;
  return { startMs: Math.min(...times), endMs: Math.max(...times) };
};

/** A break this much shorter in the video was cut out of it. Less can come from
 *  lining both games up by eye. */
const CUT_MS = 5_000;

/**
 * When in the video these points were scored, always later than the one
 * before. The camera can be off between two games, and what was scored then
 * would come out in the middle of the other game: like the points of a game
 * that isn't lined up, it isn't in the video and is left out.
 */
export const scoredInVideo = <P extends { gameIndex: number; eventTs: number }>(
  points: readonly P[],
  anchors: AnchorMap
): Map<P, number> => {
  const scored = new Map<P, number>();
  const games = linedUp(anchors);
  let last: { ms: number; eventTs: number } | null = null;
  for (const point of points) {
    const anchor = anchors[point.gameIndex];
    if (!anchor) continue;
    const { eventTs } = point;
    const ms = anchor.videoMs + (eventTs - anchor.eventTs);
    const isNextGameOn = games.some(
      ({ index, anchor: { videoMs } }) =>
        index > point.gameIndex && videoMs <= ms
    );
    if (isNextGameOn) continue;
    if (last) {
      const cutMs = eventTs - last.eventTs - (ms - last.ms);
      // Asked about first when the game was lined up, and it wasn't there.
      const isMissed = cutMs > CUT_MS && eventTs < anchor.eventTs;
      if (isMissed || ms <= last.ms) continue;
    }
    scored.set(point, ms);
    last = { ms, eventTs };
  }
  return scored;
};

/** Where to start looking for a game in the video. */
export type LineUpStart =
  /** Its point `index` was probably scored at `videoMs`. */
  | { kind: 'guess'; index: number; videoMs: number }
  /** It was played while the camera was off. */
  | { kind: 'outside' }
  /** Nothing to go by. */
  | { kind: 'unknown' };

/** Clocks disagree by a little: a point this close to the video's start may
 *  have been scored before it. */
const START_SLACK_MS = 5_000;

/**
 * Which point to line a game up by, and where: the first one the camera saw,
 * since filming often starts a few points in. The nearest game already lined up
 * says best, then the time filming started. A game that's done again goes by
 * the point it was lined up by: those before it may not be in the video.
 */
export const lineUpStart = (
  game: number,
  points: readonly { eventTs: number }[],
  anchors: AnchorMap,
  recStartMs: number | null,
  durationMs: number
): LineUpStart => {
  const [nearest] = linedUp(anchors)
    .map(({ index, anchor }) => ({ anchor, away: Math.abs(index - game) }))
    .sort((x, y) => x.away - y.away);
  const known =
    nearest?.anchor ??
    (recStartMs === null ? null : { videoMs: 0, eventTs: recStartMs });
  if (!known) return { kind: 'unknown' };
  const inVideo = points.map(
    (point) => known.videoMs + (point.eventTs - known.eventTs)
  );
  const from = nearest?.away === 0 ? known.videoMs : START_SLACK_MS;
  const index = inVideo.findIndex((ms) => ms >= from);
  const videoMs = inVideo[index];
  return videoMs === undefined || videoMs > durationMs
    ? { kind: 'outside' }
    : { kind: 'guess', index, videoMs };
};
