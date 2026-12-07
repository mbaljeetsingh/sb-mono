import { toast } from '@/components/ui/toast';
import { autoBindOnCreate } from '@/data/dynamic-urls';
import { insertMatch } from '@/data/match-create';
import { writeStorage } from '@/hooks/use-local-storage';
import { LAST_FORMAT_KEY, toStoredFormat } from '@/lib/new-match-format';
import { useAuthStore } from '@/stores/auth';
import { useSyncClient } from '@sb/sync/react';
import { useNavigate } from '@tanstack/react-router';
import { ulid } from 'ulid';
import {
  type NewMatchValues,
  enteredNames,
  toMatchInsert,
} from './new-match-form';

/** Insert the match row, then make it this device's and open control. */
export function useCreateMatch(remember: (names: string[]) => void) {
  const syncClient = useSyncClient();
  const navigate = useNavigate();
  const ownerId = useAuthStore((state) => state.user?.id ?? null);

  return async (values: NewMatchValues) => {
    const id = ulid();
    try {
      await insertMatch(toMatchInsert(id, values, ownerId));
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
    // Lists it in /matches before the first point. Local bookkeeping only:
    // IDB can be unavailable, and the row is already created.
    await syncClient
      .markCreated(id)
      .catch((error: unknown) =>
        console.warn('[new-match] markCreated failed', error)
      );
    // Puts a never-used OBS URL on this match. Not awaited: nothing here
    // depends on it.
    if (ownerId) {
      autoBindOnCreate(ownerId, id).catch((error: unknown) =>
        console.warn('[new-match] auto-bind failed', error)
      );
    }
    await navigate({ to: '/m/$id/control', params: { id } });
  };
}
