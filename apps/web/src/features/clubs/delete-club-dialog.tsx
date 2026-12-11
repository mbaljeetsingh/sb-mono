import { prefKeys } from '@sb/app';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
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
import { readStorage, writeStorage } from '@/hooks/use-local-storage';
import { toast } from '@/components/ui/toast';
import { type Club, deleteClub } from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { useRecentClubs } from './use-recent-clubs';

/** Confirm, then delete the club with every match in it. */
export function DeleteClubDialog({
  club,
  open,
  onOpenChange,
}: {
  club: Club;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { forget } = useRecentClubs();
  const [isDeleting, setIsDeleting] = useState(false);

  const confirm = async () => {
    setIsDeleting(true);
    try {
      await deleteClub(club.id);
      forget(club.id);
      if (readStorage(prefKeys.lastClub, null) === club.id) {
        writeStorage(prefKeys.lastClub, null);
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.clubs.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.matches.all });
      toast.success('Club deleted');
      await navigate({ to: '/clubs', replace: true });
    } catch (error: unknown) {
      console.warn('[clubs] delete', error);
      toast.error("Couldn't delete the club");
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
          <AlertDialogTitle>Delete {club.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This deletes the club, its player list and every result in it. The
            club's link stops working. This can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={isDeleting}
            onClick={() => void confirm()}
          >
            {isDeleting ? 'Deleting…' : 'Delete club'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
