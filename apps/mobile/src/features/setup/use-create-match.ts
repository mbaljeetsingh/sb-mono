import { handOpeningServe, namesInPlay } from '@sb/sync';
import { useSyncClient } from '@sb/sync/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { ulid } from 'ulid';

import { toast } from '@/components/toast';
import { buildMatchRow } from '@/data/matches';
import { supabase } from '@/data/supabase';
import { claimMatchHere } from '@/lib/scored-here';
import type { Setup } from './use-setup';

/** Insert the match row, then make it this device's and open its court. */
export function useCreateMatch(remember: (names: string[]) => void) {
  const client = useSyncClient();
  const [isCreating, setCreating] = useState(false);

  const create = async (setup: Setup) => {
    if (isCreating) return;
    setCreating(true);
    const id = ulid();
    const { format, players: p, isDoubles } = setup;
    try {
      const { data } = await supabase.auth.getSession();
      // Keeps the owner key on this phone: it alone scores an anonymous match.
      await client.createMatch(
        buildMatchRow(id, {
          preset: format.preset,
          bestOf: format.bestOf,
          isDoubles,
          players: p,
          ownerId: data.session?.user.id ?? null,
        })
      );
    } catch (error: unknown) {
      // No row means nothing could sync: stay here and let them retry.
      console.warn('[setup] insert failed', error);
      toast("Couldn't create match. Check your connection and try again.");
      setCreating(false);
      return;
    }
    // After the insert, so a failed create can't seed the suggestions.
    remember(namesInPlay(isDoubles, [p.a1, p.a2, p.b1, p.b2], [p.a1, p.b1]));
    // Before navigating: /m/[id] gives the court to the device that created
    // the match.
    await claimMatchHere(client, id);
    setCreating(false);
    // The court's first event serves from the side picked on setup.
    handOpeningServe(id, setup.firstServer);
    router.push(`/m/${id}`);
  };

  return { create, isCreating };
}
