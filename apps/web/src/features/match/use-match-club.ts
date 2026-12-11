import { useQuery } from '@tanstack/react-query';
import { matchClubQuery } from '@/data/clubs';

/** The club a match is in (its id), or null: none, or not known yet. */
export function useMatchClub(matchId: string): string | null {
  return useQuery(matchClubQuery(matchId)).data ?? null;
}
