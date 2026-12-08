import type { SideId } from '@sb/engine';

// Setup's first server, handed to the match it creates: the creating device
// lands on the court and seeds match.start there. In memory on purpose: a
// reload in between falls back to A, which the match's Switch server fixes
// before the first point, and nothing is left behind in storage.

const pending = new Map<string, SideId>();

/** Called by setup just before it opens the new match. */
export function handOpeningServe(matchId: string, side: SideId): void {
  if (side === 'B') pending.set(matchId, side);
  else pending.delete(matchId);
}

/** Read once, by the court seeding match.start. */
export function takeOpeningServe(matchId: string): SideId {
  const side = pending.get(matchId) ?? 'A';
  pending.delete(matchId);
  return side;
}
