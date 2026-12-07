import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/toast';
import {
  bindDynamicUrl,
  type DynamicUrl,
  renameDynamicUrl,
} from '@/data/dynamic-urls';
import { queryKeys } from '@/data/query-keys';

type BindVars = { url: DynamicUrl; matchId: string | null };

/** Bind (with undo) and rename for one owner's dynamic URLs. */
export function useDynamicUrlActions(ownerId: string) {
  const queryClient = useQueryClient();
  const listKey = queryKeys.dynamicUrls.list(ownerId);
  const onSettled = () => queryClient.invalidateQueries({ queryKey: listKey });

  const bind = useMutation({
    mutationFn: ({ url, matchId }: BindVars) => bindDynamicUrl(url, matchId),
    onMutate: async ({ url, matchId }) => {
      await queryClient.cancelQueries({ queryKey: listKey });
      const previous = queryClient.getQueryData<DynamicUrl[]>(listKey);
      queryClient.setQueryData<DynamicUrl[]>(listKey, (urls) =>
        urls?.map((u) =>
          u.id === url.id ? { ...u, current_match_id: matchId } : u
        )
      );
      return { previous };
    },
    onError: (_error, _vars, context) =>
      queryClient.setQueryData(listKey, context?.previous),
    onSettled,
  });

  const rename = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      renameDynamicUrl(id, name),
    onSettled,
  });

  // Undo rather than a confirm: the row tapped already shows which match and
  // score goes on air, and a dialog between every match is the friction this
  // feature exists to remove.
  const bindWithUndo = async (
    url: DynamicUrl,
    matchId: string | null,
    message: string
  ) => {
    const previous = url.current_match_id;
    try {
      await bind.mutateAsync({ url, matchId });
    } catch (error: unknown) {
      console.warn('[dynamic-url] bind failed', error);
      toast.error("Couldn't switch. Try again.");
      return;
    }
    toast.success(message, {
      action: {
        label: 'Undo',
        onAction: () => bind.mutate({ url, matchId: previous }),
      },
    });
  };

  return {
    putOnAir: (url: DynamicUrl, matchId: string) =>
      bindWithUndo(url, matchId, 'OBS switched to this match'),
    clear: (url: DynamicUrl) => bindWithUndo(url, null, 'Overlay cleared'),
    rename: (id: string, name: string) => rename.mutateAsync({ id, name }),
  };
}
