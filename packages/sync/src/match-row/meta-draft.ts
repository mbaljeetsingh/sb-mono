import { joinNames } from '@sb/engine';
import type { MatchMeta } from './derive';

/** The match settings form: names and tournament details as typed. */
export type MetaDraft = {
  teamA: string;
  teamB: string;
  a1: string;
  a2: string;
  b1: string;
  b2: string;
  eventName: string;
  round: string;
  category: string;
  courtLabel: string;
};

/** The form's starting values, from the row. */
export const metaDraft = (meta: MatchMeta): MetaDraft => ({
  teamA: meta.teamNames.a,
  teamB: meta.teamNames.b,
  ...meta.players,
  eventName: meta.eventName,
  round: meta.round,
  category: meta.category,
  courtLabel: meta.courtLabel,
});

/**
 * The meta update from the form. Doubles edits the four players and rebuilds
 * the joined team names from them (one separator for every writer); singles
 * edits the names directly.
 */
export const metaFromDraft = (
  v: MetaDraft,
  isDoubles: boolean
): Partial<MatchMeta> => ({
  teamNames: isDoubles
    ? { a: joinNames(v.a1, v.a2), b: joinNames(v.b1, v.b2) }
    : { a: v.teamA, b: v.teamB },
  players: isDoubles
    ? { a1: v.a1, a2: v.a2, b1: v.b1, b2: v.b2 }
    : { a1: v.teamA, a2: '', b1: v.teamB, b2: '' },
  eventName: v.eventName,
  round: v.round,
  category: v.category,
  courtLabel: v.courtLabel,
});
