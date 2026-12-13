import { forgetMatchPrefs } from '@sb/app';
import { useSyncClient } from '@sb/sync/react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { queryKeys } from '@/data/query-keys';
import { webPrefs } from '@/hooks/use-local-storage';

type DeleteMatchDialogProps = {
  matchId: string;
  /** "A vs B", named in the confirmation when known. */
  matchLabel?: string;
  /** The club it was played in: its results lose it too. */
  clubName?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs after a successful delete, e.g. to navigate away. */
  onDeleted?: () => void;
};

/** Confirm, then delete a match: its row (events cascade), this device's copy and its screen prefs. */
export function DeleteMatchDialog({
  matchId,
  matchLabel,
  clubName,
  open,
  onOpenChange,
  onDeleted,
}: DeleteMatchDialogProps) {
  const syncClient = useSyncClient();
  const queryClient = useQueryClient();
  const [isDeleting, setIsDeleting] = useState(false);

  const confirm = async () => {
    setIsDeleting(true);
    try {
      await syncClient.deleteMatch(matchId);
      // This device's screen prefs for the match go with it.
      forgetMatchPrefs(webPrefs, matchId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.matches.all });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.device.queuedMatches(),
      });
      // Realtime can't tell a club page about a delete (it can't filter
      // them by club): its list refreshes from here.
      void queryClient.invalidateQueries({ queryKey: queryKeys.clubs.all });
      toast.success('Match deleted');
      onOpenChange(false);
      onDeleted?.();
    } catch (error: unknown) {
      console.warn('[delete-match]', error);
      toast.error("Couldn't delete the match");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next: boolean) => onOpenChange(next)}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this match?</AlertDialogTitle>
          <AlertDialogDescription>
            {matchLabel && (
              <>
                <span className="font-medium text-foreground">
                  {matchLabel}
                </span>{' '}
                —{' '}
              </>
            )}
            This permanently removes the match and all its scoring history
            {clubName ? `, and its result from ${clubName}` : ''}. Anyone
            watching the overlay will lose their view. This can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={isDeleting}
            onClick={() => void confirm()}
          >
            {isDeleting ? 'Deleting…' : 'Delete match'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
