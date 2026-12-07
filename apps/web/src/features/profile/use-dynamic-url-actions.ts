import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createDynamicUrl,
  deleteDynamicUrl,
  renameDynamicUrl,
} from '@/data/dynamic-urls';
import { queryKeys } from '@/data/query-keys';

/** Create, rename and delete the user's OBS URLs; each refetches the list. */
export function useDynamicUrlActions(ownerId: string) {
  const queryClient = useQueryClient();
  const onSettled = () =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.dynamicUrls.list(ownerId),
    });
  return {
    create: useMutation({
      mutationFn: (name: string) => createDynamicUrl(ownerId, name),
      onSettled,
    }),
    rename: useMutation({
      mutationFn: ({ id, name }: { id: string; name: string }) =>
        renameDynamicUrl(id, name),
      onSettled,
    }),
    remove: useMutation({ mutationFn: deleteDynamicUrl, onSettled }),
  };
}
