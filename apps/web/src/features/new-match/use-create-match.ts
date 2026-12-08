import { handOpeningServe, LAST_FORMAT_KEY, toStoredFormat } from '@sb/sync';
import { toast } from '@/components/ui/toast';
import { autoBindOnCreate } from '@/data/dynamic-urls';
import { claimMatchHere } from '@/data/scored-here';
import { writeStorage } from '@/hooks/use-local-storage';
import { useAuthStore } from '@/stores/auth';
import { useSyncClient } from '@sb/sync/react';
import { useNavigate } from '@tanstack/react-router';
import { ulid } from 'ulid';
import {
  type NewMatchValues,
  enteredNames,
  toMatchInsert,
} from './new-match-form';

/** Insert the match row, then make it this device's and open its court. */
export function useCreateMatch(remember: (names: string[]) => void) {
  const syncClient = useSyncClient();
  const navigate = useNavigate();
  const ownerId = useAuthStore((state) => state.user?.id ?? null);

  return async (values: NewMatchValues) => {
    const id = ulid();
    try {
      // Keeps the owner key on this device: it alone scores an anonymous match.
      await syncClient.createMatch(toMatchInsert(id, values, ownerId));
    } catch (error: unknown) {
      // No row means nothing could sync: stay here and let them retry.
      console.warn('[new-match] insert failed', error);
      toast.error(
        "Couldn't create match. Check your connection and try again."
      );
      return;
    }
    writeStorage(LAST_FORMAT_KEY, toStoredFormat(values));
    // After the insert, so a failed create can't seed the suggestions.
    remember(enteredNames(values));
    // Before navigating: /m/$id gives the court to the device that created
    // the match, and lists it in history before the first point.
    await claimMatchHere(syncClient, id);
    // Puts a never-used OBS URL on this match. Not awaited: nothing here
    // depends on it.
    if (ownerId) {
      autoBindOnCreate(ownerId, id).catch((error: unknown) =>
        console.warn('[new-match] auto-bind failed', error)
      );
    }
    // The court's first event serves from the side picked on setup.
    handOpeningServe(id, values.firstServer);
    await navigate({ to: '/m/$id', params: { id } });
  };
}
