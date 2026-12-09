import {
  autoBindOnCreate,
  claimMatchHere,
  enteredNames,
  handOpeningServe,
  toMatchInsert,
} from '@sb/sync';
import { useSyncClient } from '@sb/sync/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { ulid } from 'ulid';

import { toast } from '@/components/toast';
import { supabase } from '@/data/supabase';
import type { Setup } from './use-setup';

/** Insert the match row, then make it this device's and open its court. */
export function useCreateMatch(remember: (names: string[]) => void) {
  const client = useSyncClient();
  const [isCreating, setCreating] = useState(false);

  const create = async (setup: Setup) => {
    if (isCreating) return;
    setCreating(true);
    const id = ulid();
    const { format, players, isDoubles, details } = setup;
    let ownerId: string | null = null;
    try {
      const { data } = await supabase.auth.getSession();
      ownerId = data.session?.user.id ?? null;
      // Keeps the owner key on this phone: it alone scores an anonymous match.
      await client.createMatch(
        toMatchInsert(
          id,
          {
            preset: format.preset,
            bestOf: format.bestOf,
            isDoubles,
            players,
            ...details,
          },
          ownerId
        )
      );
    } catch (error: unknown) {
      // No row means nothing could sync: stay here and let them retry.
      console.warn('[setup] insert failed', error);
      toast("Couldn't create match. Check your connection and try again.");
      setCreating(false);
      return;
    }
    // After the insert, so a failed create can't seed the suggestions.
    remember(enteredNames({ isDoubles, players }));
    // Before navigating: /m/[id] gives the court to the device that created
    // the match.
    await claimMatchHere(client, id);
    // Puts a never-used OBS URL on this match, as the web does. Not awaited:
    // nothing here depends on it.
    if (ownerId) {
      autoBindOnCreate(supabase, ownerId, id).catch((error: unknown) =>
        console.warn('[setup] auto-bind failed', error)
      );
    }
    setCreating(false);
    // The court's first event serves from the side picked on setup.
    handOpeningServe(id, setup.firstServer);
    router.push(`/m/${id}`);
  };

  return { create, isCreating };
}
