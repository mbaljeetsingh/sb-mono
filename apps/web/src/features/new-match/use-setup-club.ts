import { prefKeys } from '@sb/app';
import { useLocalStorage } from '@/hooks/use-local-storage';

/**
 * The club setup starts in: `?club=`, or with neither it nor a rematch, the
 * club of the last match started here (`sb:last-club`). Read as state, so
 * picking "No club" (which writes it without changing the URL) shows at
 * once. NewMatchScreen remembers or forgets it once the club has loaded.
 */
export function useSetupClub(
  club: string | undefined,
  rematch: string | undefined
): string | undefined {
  const [lastClub] = useLocalStorage<unknown>(prefKeys.lastClub, null);
  return (
    club ?? (!rematch && typeof lastClub === 'string' ? lastClub : undefined)
  );
}
