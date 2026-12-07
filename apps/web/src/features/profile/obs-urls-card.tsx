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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { toast } from '@/components/ui/toast';
import { type DynamicUrl, useDynamicUrls } from '@/data/dynamic-urls';
import { ObsUrlRow } from './obs-url-row';
import { useDynamicUrlActions } from './use-dynamic-url-actions';

// Where the account's permanent OBS URLs live: copy one into OBS once, then
// point it at whichever match is on air from that match's page.
export function ObsUrlsCard() {
  const { ownerId, urls, query } = useDynamicUrls();
  const actions = useDynamicUrlActions(ownerId ?? '');
  // Kept apart from the open flag so the dialog's close animation still has
  // a name to show.
  const [target, setTarget] = useState<DynamicUrl | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const create = () =>
    actions.create.mutate(`Stream ${urls.length + 1}`, {
      onSuccess: () => toast.success('OBS URL created'),
      onError: () => toast.error("Couldn't create an OBS URL"),
    });

  const confirmDelete = () => {
    if (!target) return;
    actions.remove.mutate(target.id, {
      onSuccess: () => {
        setIsDeleteOpen(false);
        toast.success('OBS URL deleted');
      },
      onError: () => toast.error("Couldn't delete that URL"),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Stream setup</CardTitle>
        <CardDescription>
          A permanent URL for OBS. Paste it into a browser source once, then
          point it at whichever match should be on air.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {query.isSuccess && urls.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You don't have one yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {urls.map((url) => (
              <ObsUrlRow
                key={url.id}
                url={url}
                onRename={(name) =>
                  actions.rename.mutateAsync({ id: url.id, name })
                }
                onDelete={() => {
                  setTarget(url);
                  setIsDeleteOpen(true);
                }}
              />
            ))}
          </ul>
        )}
        <Button
          className="self-start"
          disabled={!ownerId || actions.create.isPending}
          onClick={create}
        >
          <Plus />
          {urls.length === 0 ? 'Create my OBS URL' : 'Add another URL'}
        </Button>
      </CardContent>

      {/* Deleting strands whatever OBS has pasted, and the id can't be
          recovered, so it's worth a confirm. */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this OBS URL?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground">
                {target?.name}
              </span>
              : any OBS browser source using it will go blank, and the URL can't
              be recovered.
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
              {actions.remove.isPending ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
