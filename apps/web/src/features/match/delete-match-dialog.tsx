// STUB: replaced at merge by the match-hub agent's version.
import { useSyncClient } from '@sb/sync/react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/toast';
import { queryKeys } from '@/data/query-keys';

export function DeleteMatchDialog({
  matchId,
  matchLabel,
  open,
  onOpenChange,
  onDeleted,
}: {
  matchId: string;
  matchLabel?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const syncClient = useSyncClient();
  const queryClient = useQueryClient();
  const [isBusy, setIsBusy] = useState(false);

  const confirm = async () => {
    setIsBusy(true);
    try {
      await syncClient.deleteMatch(matchId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.matches.all });
      toast.success('Match deleted');
      onOpenChange(false);
      onDeleted?.();
    } catch (error: unknown) {
      console.warn('[delete-match]', error);
      toast.error("Couldn't delete the match");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this match?</AlertDialogTitle>
          <AlertDialogDescription>
            {matchLabel ? `${matchLabel}: this` : 'This'} permanently removes
            the match and its scoring history. This can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isBusy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isBusy}
            onClick={() => void confirm()}
          >
            {isBusy ? 'Deleting…' : 'Delete match'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
