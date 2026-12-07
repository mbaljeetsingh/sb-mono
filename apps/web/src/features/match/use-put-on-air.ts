import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/toast';
import {
  bindDynamicUrl,
  createDynamicUrl,
  type DynamicUrl,
  useDynamicUrls,
} from '@/data/dynamic-urls';
import { queryKeys } from '@/data/query-keys';

/**
 * Putting this match on the operator's permanent OBS URL, from the hub. A
 * first-ever tap creates the URL and must show it (it was never pasted into
 * OBS); later taps switch it, with Undo instead of a confirm.
 */
export function usePutOnAir(
  matchId: string,
  onCreated: (url: DynamicUrl) => void
) {
  const { ownerId, urls, query } = useDynamicUrls();
  const queryClient = useQueryClient();
  const onAir = urls.find((url) => url.current_match_id === matchId) ?? null;

  const refresh = () =>
    ownerId &&
    void queryClient.invalidateQueries({
      queryKey: queryKeys.dynamicUrls.list(ownerId),
    });

  const putOnAir = async (urlId?: string) => {
    if (!ownerId) return;
    try {
      // A tap can beat the first fetch; "none yet" must not mint a duplicate.
      const list = query.isSuccess
        ? query.data
        : ((await query.refetch({ throwOnError: true })).data ?? []);
      const target = list.find((url) => url.id === urlId) ?? list[0];
      if (!target) {
        const created = await createDynamicUrl(ownerId, 'Stream 1');
        await bindDynamicUrl(created, matchId);
        refresh();
        onCreated(created);
        return;
      }
      const previous = target.current_match_id;
      await bindDynamicUrl(target, matchId);
      refresh();
      toast.success(`${target.name} is showing this match`, {
        action: {
          label: 'Undo',
          onAction: () =>
            void bindDynamicUrl(
              { ...target, first_bound_at: 'bound' },
              previous
            )
              .then(refresh)
              .catch(() => toast.error("Couldn't switch back")),
        },
      });
    } catch (error: unknown) {
      console.warn('[put-on-air]', error);
      toast.error("Couldn't put this match on air — try again");
    }
  };

  return { isSignedIn: ownerId !== null, urls, onAir, putOnAir };
}
