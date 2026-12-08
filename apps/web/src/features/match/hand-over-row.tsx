import { Copy, RefreshCw, Smartphone } from 'lucide-react';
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
import type { QrTarget } from './qr-dialog';
import { copyLink } from './share-link';
import { SheetRow } from './sheet-row';
import { useScoringLink } from './use-scoring-link';

/** Hand scoring to a second phone: its QR carries the scorer key, the only
 *  link that lets someone else score. Owner only. */
export function HandOverRow({
  matchId,
  onShowQr,
}: {
  matchId: string;
  onShowQr: (target: QrTarget) => void;
}) {
  const link = useScoringLink(matchId);
  const [isRotateOpen, setRotateOpen] = useState(false);

  // The key is minted on first use, so both actions wait for it.
  const withLink = async (use: (url: string) => unknown) => {
    try {
      await use(await link.ensureLink());
    } catch (error: unknown) {
      console.warn('[hand-over] token', error);
      toast.error("Couldn't create the scoring link");
    }
  };
  const showQr = () =>
    withLink((url) =>
      onShowQr({
        url,
        title: 'Score from another phone',
        description:
          'Scan with the phone that should score. Anyone with this code can score until the match ends; reset it to revoke it.',
        isSensitive: true,
      })
    );

  return (
    <SheetRow
      icon={<Smartphone />}
      title="Score from another phone"
      hint="Scan to hand over scoring"
      onClick={() => void showQr()}
    >
      {link.canHandOver && (
        <div className="flex flex-wrap gap-x-4">
          <Button
            variant="link"
            size="sm"
            className="h-8 px-0 text-muted-foreground"
            onClick={() => void withLink((url) => copyLink(url, 'Scorer link'))}
          >
            <Copy />
            Copy scorer link
          </Button>
          <Button
            variant="link"
            size="sm"
            className="h-8 px-0 text-muted-foreground"
            onClick={() => setRotateOpen(true)}
          >
            <RefreshCw />
            Reset
          </Button>
          <RotateLinkDialog
            open={isRotateOpen}
            onOpenChange={setRotateOpen}
            onRotate={link.reset}
          />
        </div>
      )}
    </SheetRow>
  );
}

// Rotating kicks any co-scorer mid-rally, so it's confirmed first.
function RotateLinkDialog({
  open,
  onOpenChange,
  onRotate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRotate: () => Promise<string>;
}) {
  const [isBusy, setBusy] = useState(false);
  const rotate = async () => {
    setBusy(true);
    try {
      await onRotate();
      onOpenChange(false);
      toast.success('Scoring link reset. Old codes no longer work.');
    } catch (error: unknown) {
      console.warn('[hand-over] rotate', error);
      toast.error("Couldn't reset the scoring link");
    } finally {
      setBusy(false);
    }
  };
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next: boolean) => onOpenChange(next)}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset the scoring link?</AlertDialogTitle>
          <AlertDialogDescription>
            Anyone scoring with the old code drops to watching within a second.
            Show the new code to whoever should keep scoring.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isBusy}>Cancel</AlertDialogCancel>
          <Button disabled={isBusy} onClick={() => void rotate()}>
            {isBusy ? 'Resetting…' : 'Reset'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
