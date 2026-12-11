import { prefKeys } from '@sb/app';
import { useCallback } from 'react';
import { type StorageKey, useLocalStorage } from '@/hooks/use-local-storage';

// Clubs this device opened, newest first, so someone who came from a
// WhatsApp link finds their club again on /clubs without an account.

export type RecentClub = { id: string; name: string };

const MAX_RECENT = 8;
const KEY: StorageKey = prefKeys.recentClubs;

const isRecentClubs = (value: unknown): value is RecentClub[] =>
  Array.isArray(value) &&
  value.every(
    (entry: unknown) =>
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as RecentClub).id === 'string' &&
      typeof (entry as RecentClub).name === 'string'
  );

export function useRecentClubs() {
  const [clubs, setClubs] = useLocalStorage<RecentClub[]>(
    KEY,
    [],
    isRecentClubs
  );

  const remember = useCallback(
    (club: RecentClub) =>
      setClubs((current) => {
        const first = current[0];
        if (first?.id === club.id && first.name === club.name) return current;
        return [club, ...current.filter((c) => c.id !== club.id)].slice(
          0,
          MAX_RECENT
        );
      }),
    [setClubs]
  );

  const forget = useCallback(
    (clubId: string) =>
      setClubs((current) => current.filter((c) => c.id !== clubId)),
    [setClubs]
  );

  return { clubs, remember, forget };
}
