import { RefreshCw, Smartphone } from 'lucide-react';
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
import { SheetRow } from './sheet-row';
import { useScoringLink } from './use-scoring-link';

/** Hand scoring to a second phone: its QR opens this match's court there. */
export function HandOverRow({
  matchId,
  onShowQr,
}: {
  matchId: string;
  onShowQr: (target: QrTarget) => void;
}) {
  const link = useScoringLink(matchId);
  const [isRotateOpen, setRotateOpen] = useState(false);

  const showQr = async () => {
    try {
      onShowQr({
        url: await link.ensureLink(),
        title: 'Score from another phone',
        description: link.isOwner
          ? 'Scan with the phone that should score. Anyone with this link can score; regenerate it to revoke it.'
          : 'Scan with the phone that should score.',
        isSensitive: true,
      });
    } catch (error: unknown) {
      console.warn('[hand-over] token', error);
      toast.error("Couldn't create the scoring link");
    }
  };

  return (
    <SheetRow
      icon={<Smartphone />}
      title="Score from another phone"
      hint="Scan to hand over scoring"
      onClick={() => void showQr()}
    >
      {link.canRotate && (
        <>
          <Button
            variant="link"
            size="sm"
            className="h-8 px-0 text-muted-foreground"
            onClick={() => setRotateOpen(true)}
          >
            <RefreshCw />
            Regenerate the link (revokes the old one)
          </Button>
          <RotateLinkDialog
            open={isRotateOpen}
            onOpenChange={setRotateOpen}
            onRotate={link.rotate}
          />
        </>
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
      toast.success('New scoring link generated — old links are revoked');
    } catch (error: unknown) {
      console.warn('[hand-over] rotate', error);
      toast.error("Couldn't regenerate the scoring link");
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
          <AlertDialogTitle>Regenerate the scoring link?</AlertDialogTitle>
          <AlertDialogDescription>
            Anyone using the old link is sent to the scoreboard within a second.
            Share the new link with whoever should keep scoring.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isBusy}>Cancel</AlertDialogCancel>
          <Button disabled={isBusy} onClick={() => void rotate()}>
            {isBusy ? 'Regenerating…' : 'Regenerate'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
