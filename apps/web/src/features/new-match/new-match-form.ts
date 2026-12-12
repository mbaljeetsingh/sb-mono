import type { SportPresetId } from '@sb/engine';
import {
  isPresetId,
  missingSlots,
  NO_DETAILS,
  NO_PLAYERS,
  type FormatChoice,
  formatForSport,
  type RematchSource,
  rematchSetup,
  type Slot,
  type SportId,
  sportIdFromPreset,
} from '@sb/sync';
import { z } from 'zod';
import type { Club } from '@/data/clubs';
import { readSlots } from '@/lib/club-players';

// The web's setup form: the zod schema react-hook-form validates against.
// The row it creates, which names it needs and how a rematch seeds it are
// @sb/sync's.

export {
  enteredNames,
  missingSlots,
  slotsFor,
  toMatchInsert,
  type Slot,
} from '@sb/sync';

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

export const blankMatch = (format: FormatChoice): NewMatchValues => ({
  ...format,
  players: NO_PLAYERS,
  firstServer: 'A',
  ...NO_DETAILS,
});

/** Setup in a club (`?club=`): one game, with the latest match's sport,
 *  points and players when there is one (usually the people still playing),
 *  else the club's first sport on an empty court, in doubles where the
 *  sport has it: what groups mostly play. */
export function clubValues(
  club: Pick<Club, 'sports' | 'players'>,
  latest: RematchSource | null = null
): NewMatchValues {
  // One game, as Add result: a group plays one and changes teams. The
  // result page makes it a best of 3 if they play on.
  const sport = latest ? sportIdFromPreset(latest.sport_preset) : null;
  if (latest && sport && club.sports.includes(sport)) {
    // Its names and format; one game, and no event details.
    const values = { ...rematchValues(latest, club), bestOf: 1, ...NO_DETAILS };
    // A player removed since stays off the court: starting with their name
    // would bring them back into the club.
    for (const [slot, id] of Object.entries(readSlots(latest.club_players))) {
      if (club.players.some((player) => player.id === id && player.isRemoved)) {
        values.players[slot as Slot] = '';
      }
    }
    return values;
  }
  return blankMatch({
    ...formatForSport(club.sports[0] ?? 'badminton', true),
    bestOf: 1,
  });
}

/** A previous match's settings and names as a fresh form; a rematch starts
 *  from the near end serving, like a new match. In a club, each player keeps
 *  the club's current name: a player renamed since stays the same player. */
export function rematchValues(
  row: RematchSource,
  club: Pick<Club, 'players'> | null = null
): NewMatchValues {
  const { format, players: names, details } = rematchSetup(row);
  const players = { ...names };
  if (club) {
    for (const [slot, id] of Object.entries(readSlots(row.club_players))) {
      const name = club.players.find((player) => player.id === id)?.name;
      if (name) players[slot as keyof typeof players] = name;
    }
  }
  return { ...format, players, firstServer: 'A', ...details };
}
