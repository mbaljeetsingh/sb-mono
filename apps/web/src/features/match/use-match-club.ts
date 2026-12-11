import { useMatchRow } from '@sb/sync/react';

/**
 * The club a match is in: its id, null for none, or undefined while the
 * match row hasn't loaded. Read from the synced row, so it holds offline.
 */
export function useMatchClub(matchId: string): string | null | undefined {
  const { row, loaded } = useMatchRow(matchId);
  if (!row) return loaded ? null : undefined;
  return row.club_id ?? null;
}
