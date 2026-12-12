import { z } from 'zod';

// What the club page shows, kept in its URL so coming back (or sharing the
// link) keeps it: the leaderboard's period, sport and doubles or singles,
// and the results' period. Defaults (the first sport, doubles) are left out;
// a period left out means the shortest one with results.

const period = z.enum(['today', 'week', 'month', 'all']);

export const clubViewSearch = z.object({
  period: period.optional().catch(undefined),
  sport: z.string().min(1).optional().catch(undefined),
  players: z.enum(['doubles', 'singles']).optional().catch(undefined),
  results: period.optional().catch(undefined),
  /** The games sheet open on the club page: its pairing's key (day, sport,
   *  players), so Back from one of its games finds it open again, whichever
   *  game was deleted. Not kept for the tab's next visit. */
  games: z.string().min(1).optional().catch(undefined),
  /** The player whose sheet is open, from the leaderboard: a link to it
   *  opens on their numbers. Not kept for the tab's next visit. */
  player: z.string().min(1).optional().catch(undefined),
  /** The club's join key, from an invite link: opens the sheet where a
   *  signed-in player links their name. Dropped once they have. Not kept
   *  for the tab's next visit. */
  join: z.string().min(1).optional().catch(undefined),
  /** The day a shared leaderboard was shared (`2026-12-11`): its period is
   *  that day's, so "Today" opened tomorrow still shows that day. */
  on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
});

export type ClubView = z.infer<typeof clubViewSearch>;

/** A change to the view; a default value clears its key. */
export type SetClubView = (patch: Partial<ClubView>) => void;

// The view last shown in this tab, so coming back to the club without its
// query (the back button, the Clubs tab) shows it again.
const storageKey = (clubId: string) => `sb:club-view:${clubId}`;

export function savedClubView(clubId: string): ClubView | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(storageKey(clubId));
    const view = raw ? clubViewSearch.parse(JSON.parse(raw)) : null;
    return view && Object.values(view).some(Boolean) ? view : null;
  } catch (error: unknown) {
    console.warn('[clubs] unreadable saved view', error);
    return null;
  }
}

export function saveClubView(clubId: string, view: ClubView) {
  if (typeof window === 'undefined') return;
  // A sheet left open isn't part of what the page shows next time.
  const { games: _games, player: _player, join: _join, ...kept } = view;
  try {
    window.sessionStorage.setItem(storageKey(clubId), JSON.stringify(kept));
  } catch (error: unknown) {
    // Private mode or full: the query still holds it.
    console.warn('[clubs] view not saved', error);
  }
}
