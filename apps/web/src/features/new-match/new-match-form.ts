import {
  getPreset,
  joinNames,
  legalDoubles,
  type SportPresetId,
} from '@sb/engine';
import {
  DEFAULT_OVERLAY_THEME,
  DEFAULT_SCOREBOARD_THEME,
  isPresetId,
  type PlayerNames,
  namesInPlay,
  type FormatChoice,
  formatForSport,
  gamesToWinOf,
} from '@sb/sync';
import { z } from 'zod';
import type { MatchInsert, RematchSource } from '@/data/match-create';
import { type SportId, sportIdFromPreset } from '@/lib/sports';

export type Slot = keyof PlayerNames;

export const slotsFor = (isDoubles: boolean): Slot[] =>
  isDoubles ? ['a1', 'a2', 'b1', 'b2'] : ['a1', 'b1'];

export const slotLabel = (slot: Slot, isDoubles: boolean): string =>
  isDoubles
    ? `Team ${slot[0]?.toUpperCase()} · player ${slot[1]}`
    : slot === 'a1'
      ? 'Player 1'
      : 'Player 2';

const players = z.object({
  a1: z.string(),
  a2: z.string(),
  b1: z.string(),
  b2: z.string(),
});

/** The empty name fields of the mode in play. Every visible name is required. */
export const missingSlots = (v: {
  isDoubles: boolean;
  players: PlayerNames;
}): Slot[] => slotsFor(v.isDoubles).filter((slot) => !v.players[slot].trim());

export const newMatchSchema = z
  .object({
    sport: z.custom<SportId>((v) => typeof v === 'string'),
    isDoubles: z.boolean(),
    preset: z.custom<SportPresetId>(isPresetId),
    bestOf: z.number().int().min(1),
    players,
    /** Who serves first: Team A (the near end) unless switched on setup. */
    firstServer: z.enum(['A', 'B']),
    eventName: z.string(),
    round: z.string(),
    courtLabel: z.string(),
    overlayTheme: z.string(),
    scoreboardTheme: z.string(),
  })
  .superRefine((values, ctx) => {
    for (const slot of missingSlots(values)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['players', slot],
        message: 'Enter a name',
      });
    }
  });

export type NewMatchValues = z.infer<typeof newMatchSchema>;

const NO_PLAYERS: PlayerNames = { a1: '', a2: '', b1: '', b2: '' };

export const blankMatch = (format: FormatChoice): NewMatchValues => ({
  ...format,
  players: NO_PLAYERS,
  firstServer: 'A',
  eventName: '',
  round: '',
  courtLabel: '',
  overlayTheme: DEFAULT_OVERLAY_THEME,
  scoreboardTheme: DEFAULT_SCOREBOARD_THEME,
});

/** The names this match actually has: partner fields count only in doubles. */
export const enteredNames = ({
  isDoubles,
  players: p,
}: Pick<NewMatchValues, 'isDoubles' | 'players'>): string[] =>
  namesInPlay(isDoubles, [p.a1, p.a2, p.b1, p.b2], [p.a1, p.b1]);

const orNull = (s: string) => s.trim() || null;

/**
 * The `matches` row. `team_name_*` and `players` must encode the same order
 * (themes split the joined name when `players` is absent), and hidden
 * partner fields never reach a singles row.
 */
export function toMatchInsert(
  id: string,
  v: NewMatchValues,
  ownerId: string | null
): MatchInsert {
  const p = v.players;
  const partner = (name: string) => (v.isDoubles ? name.trim() : '');
  const team = (p1: string, p2: string) =>
    orNull(v.isDoubles ? joinNames(p1, p2) : p1);
  return {
    id,
    owner_id: ownerId,
    sport_family: 'racquet',
    sport_preset: v.preset,
    config: { gamesToWin: gamesToWinOf(v.bestOf) },
    overlay_theme_id: v.overlayTheme,
    scoreboard_theme_id: v.scoreboardTheme,
    is_doubles: v.isDoubles,
    team_name_a: team(p.a1, p.a2),
    team_name_b: team(p.b1, p.b2),
    players: {
      a1: p.a1.trim(),
      a2: partner(p.a2),
      b1: p.b1.trim(),
      b2: partner(p.b2),
    },
    event_name: orNull(v.eventName),
    round: orNull(v.round),
    court_label: orNull(v.courtLabel),
  };
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const firstName = (joined: string | null) =>
  (joined ?? '').split(/\s*\/\s*/)[0] ?? '';

/** A previous match's settings and names as a fresh form. */
export function rematchValues(row: RematchSource): NewMatchValues {
  const preset = isPresetId(row.sport_preset) ? row.sport_preset : null;
  const sport = sportIdFromPreset(preset);
  const base = formatForSport(sport, !!row.is_doubles);
  const config = (row.config ?? {}) as { gamesToWin?: unknown };
  const gamesToWin =
    typeof config.gamesToWin === 'number' && config.gamesToWin >= 1
      ? config.gamesToWin
      : gamesToWinOf(base.bestOf);
  const stored = (row.players ?? {}) as Record<string, unknown>;
  const isDoubles = legalDoubles(sport, !!row.is_doubles);
  return {
    sport,
    isDoubles,
    preset: preset && getPreset(preset).sport === sport ? preset : base.preset,
    bestOf: gamesToWin * 2 - 1,
    players: isDoubles
      ? {
          a1: text(stored.a1),
          a2: text(stored.a2),
          b1: text(stored.b1),
          b2: text(stored.b2),
        }
      : {
          ...NO_PLAYERS,
          a1: firstName(row.team_name_a) || text(stored.a1),
          b1: firstName(row.team_name_b) || text(stored.b1),
        },
    firstServer: 'A',
    eventName: row.event_name ?? '',
    round: row.round ?? '',
    courtLabel: row.court_label ?? '',
    overlayTheme: row.overlay_theme_id || DEFAULT_OVERLAY_THEME,
    scoreboardTheme: row.scoreboard_theme_id || DEFAULT_SCOREBOARD_THEME,
  };
}
