// Helpers for the golden tests (registry-golden.test.ts): a stable
// fingerprint of a preset's rules, the append-only comparison against the
// committed golden, and the compact log encoding of the golden replays.

import { applyRacquetUndo } from '../index';
import type {
  RacquetConfig,
  RacquetEvent,
  RacquetState,
  SideId,
} from '../sports/racquet-shared';

/** JSON with object keys sorted at every depth and undefined dropped, so the
 *  same rules always print the same, whatever order the preset spells them. */
export const canonicalJson = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0
          )
        )
      : v
  );

/** 64-bit FNV-1a over the UTF-16 code units, as 16 hex digits. Not a
 *  security hash: it only has to notice a preset's rules changing. */
export const fnv1a64 = (text: string): string => {
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i));
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0');
};

/** The rules a preset id stands for. `displayName` is left out: it is the
 *  picker's label, and renaming one doesn't rescore anything. */
export const configFingerprint = (cfg: RacquetConfig): string => {
  const { displayName: _label, ...rules } = cfg;
  return fnv1a64(canonicalJson(rules));
};

export type GoldenEntry = { sport: string; scoring: string; config: string };
export type PresetGolden = Record<string, GoldenEntry>;

export const goldenEntry = (cfg: RacquetConfig): GoldenEntry => ({
  sport: cfg.sport,
  scoring: cfg.scoring,
  config: configFingerprint(cfg),
});

export type GoldenCheck = {
  /** Recorded ids the registry no longer has. Stored matches carry them. */
  missing: string[];
  /** Recorded ids that now resolve to different rules. */
  changed: { id: string; recorded: GoldenEntry; now: GoldenEntry }[];
  /** Ids the golden doesn't list yet, with the line to add. */
  added: { id: string; entry: GoldenEntry }[];
};

/** Compare the registry with the append-only golden. Only `missing` and
 *  `changed` are failures; a new id just needs recording. */
export const checkGolden = (
  golden: PresetGolden,
  presets: Record<string, { config: RacquetConfig }>
): GoldenCheck => {
  const out: GoldenCheck = { missing: [], changed: [], added: [] };
  for (const [id, recorded] of Object.entries(golden)) {
    // Not getPreset(): it falls back to badminton-21 for an unknown id,
    // which is exactly the silent rescoring this lock is here to catch.
    const preset = Object.hasOwn(presets, id) ? presets[id] : undefined;
    if (!preset) {
      out.missing.push(id);
      continue;
    }
    const now = goldenEntry(preset.config);
    if (canonicalJson(now) !== canonicalJson(recorded)) {
      out.changed.push({ id, recorded, now });
    }
  }
  for (const [id, preset] of Object.entries(presets)) {
    if (!Object.hasOwn(golden, id)) {
      out.added.push({ id, entry: goldenEntry(preset.config) });
    }
  }
  return out;
};

// ---------------------------------------------------------------------------
// Golden replays
// ---------------------------------------------------------------------------

/**
 * One character per operator action: A / B a rally won by that side, s ends
 * changed, g the next game started (or a game ended by hand), u Undo (a log
 * trim, as the app does it), y / r a yellow / red card against A, Y / R
 * against B.
 */
export const decodeLog = (
  code: string,
  server: SideId,
  doubles: boolean
): RacquetEvent[] => {
  let n = 0;
  const ev = (e: Record<string, unknown>) =>
    ({
      id: 'g' + String(++n).padStart(5, '0'),
      ts: 1_700_000_000_000 + n,
      ...e,
    }) as RacquetEvent;
  let log: RacquetEvent[] = [
    ev({
      type: 'match.start',
      serverSide: server,
      serverCourt: 'right',
      isDoubles: doubles,
    }),
  ];
  for (const c of code) {
    if (c === 'u') {
      log = applyRacquetUndo(log);
      continue;
    }
    const e =
      c === 'A' || c === 'B'
        ? { type: 'point', side: c }
        : c === 's'
          ? { type: 'sides.swap' }
          : c === 'g'
            ? { type: 'game.end' }
            : c === 'y' || c === 'r'
              ? {
                  type: 'penalty',
                  side: 'A',
                  card: c === 'y' ? 'yellow' : 'red',
                }
              : c === 'Y' || c === 'R'
                ? {
                    type: 'penalty',
                    side: 'B',
                    card: c === 'Y' ? 'yellow' : 'red',
                  }
                : null;
    if (!e) throw new Error('unknown log code ' + JSON.stringify(c));
    log.push(ev(e));
  }
  return log;
};

/** Small seeded PRNG (mulberry32), for drafting new replay logs. */
const mulberry32 = (seed: number) => () => {
  let a = (seed = (seed + 0x6d2b79f5) | 0);
  a = Math.imul(a ^ (a >>> 15), 1 | a);
  a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
};

export type ReplayGolden = {
  preset: string;
  server: SideId;
  doubles: boolean;
  log: string;
  final: ReturnType<typeof replayProjection>;
  trace: string;
};

/** Draft a golden replay for a preset that has none: a deterministic log of
 *  rallies (with the odd swap, Undo and card) cut at the rally that ends the
 *  match, and the values to record for it. */
export const draftReplay = (
  id: string,
  cfg: RacquetConfig,
  doubles: boolean,
  reduce: (events: RacquetEvent[], cfg: RacquetConfig) => RacquetState
): ReplayGolden => {
  const rnd = mulberry32(Number.parseInt(fnv1a64(id).slice(0, 8), 16));
  const server: SideId = rnd() < 0.5 ? 'A' : 'B';
  const bias = 0.4 + rnd() * 0.2;
  const over = (code: string) =>
    reduce(decodeLog(code, server, doubles), cfg).matchOver;
  let code = '';
  for (let i = 0; i < 4000 && !(i % 20 === 0 && i > 0 && over(code)); i++) {
    const r = rnd();
    code +=
      r < 0.01
        ? 's'
        : r < 0.02
          ? 'u'
          : r < 0.025
            ? 'y'
            : r < 0.03
              ? 'R'
              : rnd() < bias
                ? 'A'
                : 'B';
  }
  let lo = 1;
  let hi = code.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (over(code.slice(0, mid))) hi = mid;
    else lo = mid + 1;
  }
  const log = code.slice(0, hi);
  const events = decodeLog(log, server, doubles);
  return {
    preset: id,
    server,
    doubles,
    log,
    final: replayProjection(reduce(events, cfg)),
    trace: traceFingerprint(events, (e) => reduce(e, cfg)),
  };
};

/** What a replay is pinned on: the result and the seat it left. */
export const replayProjection = (s: RacquetState) => ({
  games: s.games,
  gamesWon: s.gamesWon,
  points: s.points,
  matchOver: s.matchOver,
  winner: s.winner,
  servingSide: s.servingSide,
  serverCourt: s.serverCourt,
  serverSlot: s.serverSlot,
  receiverSlot: s.receiverSlot,
  sidesSwapped: s.sidesSwapped,
  cards: s.cards,
});

/** Fingerprint of the score, serve and flags after every event of a
 *  replay, so a change anywhere mid-match shows, not only in the result. A
 *  fixed projection rather than the whole state, so adding a field to
 *  RacquetState doesn't trip it. */
export const traceFingerprint = (
  log: RacquetEvent[],
  reduce: (events: RacquetEvent[]) => RacquetState
): string =>
  fnv1a64(
    log
      .map((_, i) => {
        const s = reduce(log.slice(0, i + 1));
        return canonicalJson({
          ...replayProjection(s),
          betweenGames: s.betweenGames,
          inTiebreak: s.inTiebreak,
          serverNumber: s.serverNumber,
          gamePoint: s.gamePoint,
          setPoint: s.setPoint,
          matchPoint: s.matchPoint,
          isDeuce: s.isDeuce,
          decidingPoint: s.decidingPoint,
          atInterval: s.atInterval,
          endsChange: s.endsChange,
        });
      })
      .join('\n')
  );
