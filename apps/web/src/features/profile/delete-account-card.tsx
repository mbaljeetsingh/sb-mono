import { useSyncClient } from '@sb/sync/react';
import { useNavigate } from '@tanstack/react-router';
import { Loader2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { deleteMyAccount } from '@/data/account';
import { errorMessage } from '@/lib/errors';
import { signOut, useAuthStore } from '@/stores/auth';
import { clearDeviceData } from '@sb/app';
import { webPrefs } from '@/hooks/use-local-storage';
import { ProfileSection } from './profile-section';

// The public /delete-account page tells people to type this word.
const CONFIRM_WORD = 'DELETE';

/** In-app account deletion: Apple and Play both require one. */
export function DeleteAccountCard() {
  const userId = useAuthStore((state) => state.user?.id);
  const syncClient = useSyncClient();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canConfirm = confirmText.trim().toUpperCase() === CONFIRM_WORD;

  const open = () => {
    setConfirmText('');
    setError(null);
    setIsOpen(true);
  };

  const confirm = async () => {
    if (!userId || !canConfirm) return;
    setIsDeleting(true);
    setError(null);
    try {
      const matchIds = await deleteMyAccount(userId);
      await clearDeviceData(webPrefs, syncClient.store, matchIds);
      // Local scope: the server-side session went with the user.
      await signOut({ scope: 'local' });
      toast.success('Your account was deleted');
      await navigate({ to: '/new', replace: true });
    } catch (caught: unknown) {
      setError(
        errorMessage(caught, 'Could not delete your account. Please try again.')
      );
      setIsDeleting(false);
    }
  };

  return (
    <ProfileSection
      id="delete-account"
      title="Delete account"
      description="Permanently deletes your account and every match you own, with their scores."
      className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-fg-muted">
        Shared links for those matches stop working and player names saved on
        this device are cleared. Matches scored without signing in stay.
      </p>
      <Button
        variant="destructive"
        className="h-11 shrink-0 px-4"
        onClick={open}
      >
        Delete account
      </Button>

      <Dialog
        open={isOpen}
        onOpenChange={(next) => !isDeleting && setIsOpen(next)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TriangleAlert className="size-5 text-destructive" />
              Delete your account?
            </DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground marker:text-destructive">
            <li>Your profile, photo and sign-in are removed</li>
            <li>Matches you own are deleted, with their scores</li>
            <li>Your OBS URLs stop working</li>
            <li>Player names saved on this device are cleared</li>
          </ul>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor="confirm-delete">
              Type <span className="font-semibold">{CONFIRM_WORD}</span> to
              confirm
            </FieldLabel>
            <Input
              id="confirm-delete"
              value={confirmText}
              placeholder={CONFIRM_WORD}
              autoComplete="off"
              disabled={isDeleting}
              onChange={(event) => setConfirmText(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={isDeleting}
              onClick={() => setIsOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!canConfirm || isDeleting}
              onClick={() => void confirm()}
            >
              {isDeleting && <Loader2 className="animate-spin" />}
              {isDeleting ? 'Deleting…' : 'Delete my account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ProfileSection>
  );
}
