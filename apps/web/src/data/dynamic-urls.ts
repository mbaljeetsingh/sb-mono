import {
  autoBindOnCreate as autoBind,
  bindDynamicUrl as bindDynamicUrlRow,
  DYNAMIC_URL_COLUMNS,
  type DynamicUrl,
  fetchDynamicUrls as fetchDynamicUrlRows,
} from '@sb/sync';
import { useAuthStore } from '@/stores/auth';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { ulid } from 'ulid';
import { queryKeys } from './query-keys';
import { supabase } from './supabase';

// Operator side of dynamic overlay URLs: an account's stable OBS links, each
// pointing at whichever match is on air. Signed-in only; RLS gates every
// write to the owner. The overlay's read side is useDynamicBinding (@sb/sync).

export type { DynamicUrl };

export const DYNAMIC_URL_NAME_MAX = 40;
const COLUMNS = DYNAMIC_URL_COLUMNS;

const fetchDynamicUrls = (ownerId: string) =>
  fetchDynamicUrlRows(supabase, ownerId);

export const dynamicUrlsQuery = (ownerId: string) =>
  queryOptions({
    queryKey: queryKeys.dynamicUrls.list(ownerId),
    queryFn: () => fetchDynamicUrls(ownerId),
  });

export async function createDynamicUrl(
  ownerId: string,
  name: string
): Promise<DynamicUrl> {
  const { data, error } = await supabase
    .from('dynamic_urls')
    .insert({ id: ulid(), owner_id: ownerId, name: clampName(name) })
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

export async function renameDynamicUrl(id: string, name: string) {
  const trimmed = clampName(name);
  if (!trimmed) throw new Error('A name is required');
  // The id never changes, so the URL pasted into OBS keeps working.
  const { error } = await supabase
    .from('dynamic_urls')
    .update({ name: trimmed })
    .eq('id', id);
  if (error) throw error;
}

/** Point a URL at a match, or clear it with null (@sb/sync). */
export const bindDynamicUrl = (
  url: Pick<DynamicUrl, 'id' | 'first_bound_at'>,
  matchId: string | null
) => bindDynamicUrlRow(supabase, url, matchId);

export async function deleteDynamicUrl(id: string) {
  // .select() so a delete RLS filtered to nothing reads as the failure it is.
  const { data, error } = await supabase
    .from('dynamic_urls')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data.length) throw new Error('Dynamic URL not found');
}

/** On match creation: bind the first never-bound URL (@sb/sync). */
export const autoBindOnCreate = (ownerId: string, matchId: string) =>
  autoBind(supabase, ownerId, matchId);

/**
 * The signed-in user's dynamic URLs, kept live: the point of them is rebinding
 * from a phone while a laptop shows what's on air. Empty when signed out.
 */
export function useDynamicUrls() {
  const ownerId = useAuthStore((state) => state.user?.id ?? null);
  const queryClient = useQueryClient();
  const query = useQuery({
    ...dynamicUrlsQuery(ownerId ?? ''),
    enabled: ownerId !== null,
  });

  useEffect(() => {
    if (!ownerId) return;
    const channel = supabase
      .channel(`dynamic-urls:${ownerId}:${ulid()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'dynamic_urls',
          filter: `owner_id=eq.${ownerId}`,
        },
        () =>
          void queryClient.invalidateQueries({
            queryKey: queryKeys.dynamicUrls.list(ownerId),
          })
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [ownerId, queryClient]);

  return { ownerId, urls: ownerId ? (query.data ?? []) : [], query };
}

const clampName = (name: string) => name.trim().slice(0, DYNAMIC_URL_NAME_MAX);
