import type { Players } from '@sb/engine';
import type { FormatChoice } from '@sb/sync';
import { useEffect, useState } from 'react';

import { toast } from '@/components/toast';
import { fetchRematchSource, rematchSetup } from '@/data/matches';
import { supabase } from '@/data/supabase';

export type RematchSetup = { format: FormatChoice; players: Players };

/** `/?rematch=<id>`: the finished match's format and players, once
 *  fetched; null until then (and without an id). */
export function useRematch(matchId: string | undefined): RematchSetup | null {
  const [loaded, setLoaded] = useState<{
    id: string;
    setup: RematchSetup;
  } | null>(null);
  useEffect(() => {
    if (!matchId) return;
    let isCurrent = true;
    fetchRematchSource(supabase, matchId)
      .then((row) => {
        if (isCurrent && row)
          setLoaded({ id: matchId, setup: rematchSetup(row) });
      })
      .catch((error: unknown) => {
        console.warn('[setup] rematch', error);
        toast("Couldn't load the last match's players");
      });
    return () => {
      isCurrent = false;
    };
  }, [matchId]);
  return loaded && loaded.id === matchId ? loaded.setup : null;
}
