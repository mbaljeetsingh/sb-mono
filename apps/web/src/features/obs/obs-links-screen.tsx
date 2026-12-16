import { Plus } from 'lucide-react';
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
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { type DynamicUrl, useDynamicUrls } from '@/data/dynamic-urls';
import { useDynamicUrlActions } from '@/features/dynamic/use-dynamic-url-actions';
import { ObsUrlRow } from './obs-url-row';

/**
 * /obs: the account's permanent OBS links. Copy one into OBS once, then put
 * whichever match is on air from that match's sheet. A streaming tool, so a
 * page of its own (from More, the account menu and the match sheet), not a
 * part of the profile.
 */
export function ObsLinksScreen() {
  const { ownerId, urls, query } = useDynamicUrls();
  const actions = useDynamicUrlActions(ownerId ?? '');
  // Kept apart from the open flag so the dialog's close animation still has
  // a name to show.
  const [target, setTarget] = useState<DynamicUrl | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const isEmpty = query.isSuccess && urls.length === 0;

  const create = () =>
    actions.create.mutate(`Stream ${urls.length + 1}`, {
      onSuccess: () => toast.success('OBS link created'),
      onError: () => toast.error("Couldn't create an OBS link"),
    });

  const confirmDelete = () => {
    if (!target) return;
    actions.remove.mutate(target.id, {
      onSuccess: () => {
        setIsDeleteOpen(false);
        toast.success('OBS link deleted');
      },
      onError: () => toast.error("Couldn't delete that link"),
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-1.5 pt-4 pb-10 sm:px-0 sm:pt-10">
      <header className="px-1">
        <h1 className="text-2xl font-bold tracking-tight">OBS links</h1>
        <p className="mt-0.5 text-sm text-fg-muted">
          Permanent overlay links. Paste one into an OBS browser source once,
          then put any match on air from that match's sheet.
        </p>
      </header>
      {isEmpty ? (
        <p className="rounded-3xl bg-card p-5 text-sm text-fg-muted">
          No OBS links yet. Create one and it stays the same for every match you
          stream.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {urls.map((url) => (
            <ObsUrlRow
              key={url.id}
              url={url}
              onRename={actions.rename}
              onClear={() => void actions.clear(url)}
              onDelete={() => {
                setTarget(url);
                setIsDeleteOpen(true);
              }}
            />
          ))}
        </ul>
      )}
      <Button
        variant="secondary"
        className="h-11 self-start px-4"
        disabled={!ownerId || actions.create.isPending}
        onClick={create}
      >
        <Plus />
        {urls.length === 0 ? 'Create an OBS link' : 'Add another link'}
      </Button>

      {/* Deleting strands whatever OBS has pasted, and the id can't be
          recovered, so it's worth a confirm. */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this OBS link?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">
                {target?.name}
              </span>
              : any OBS browser source using it will go blank, and the link
              can't be recovered.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actions.remove.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={actions.remove.isPending}
              onClick={confirmDelete}
            >
              {actions.remove.isPending ? 'Deleting…' : 'Delete link'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
