import { useNavigate } from '@tanstack/react-router';
import { QrCode, RefreshCw, Smartphone } from 'lucide-react';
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
import { HubRow } from './hub-row';
import type { QrTarget } from './qr-dialog';
import { useScoringLink } from './use-scoring-link';

/** Score here, or hand scoring to another device by QR. */
export function ScoreRow({
  matchId,
  onShowQr,
}: {
  matchId: string;
  onShowQr: (target: QrTarget) => void;
}) {
  const navigate = useNavigate();
  const link = useScoringLink(matchId);
  const [isRotateOpen, setRotateOpen] = useState(false);

  const showQr = async () => {
    try {
      onShowQr({
        url: await link.ensureLink(),
        title: 'Control',
        description: link.isOwner
          ? 'Scan with the device you want to score on. Anyone with this link can score — use the rotate button to revoke it.'
          : 'Scan with the device you want to score on.',
        isSensitive: true,
      });
    } catch (error: unknown) {
      console.warn('[score-row] token', error);
      toast.error("Couldn't create the scoring link");
    }
  };

  return (
    <HubRow
      icon={<Smartphone />}
      title="Score"
      hint="This device, or scan to score from another"
      actions={
        <>
          {link.canRotate && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Regenerate scoring link (revokes the current one)"
              onClick={() => setRotateOpen(true)}
            >
              <RefreshCw />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Show Control URL as QR code"
            onClick={() => void showQr()}
          >
            <QrCode />
          </Button>
          <Button
            size="sm"
            onClick={() =>
              void navigate({ to: '/m/$id/control', params: { id: matchId } })
            }
          >
            Open Control
          </Button>
          <RotateLinkDialog
            open={isRotateOpen}
            onOpenChange={setRotateOpen}
            onRotate={link.rotate}
          />
        </>
      }
    />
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
      console.warn('[score-row] rotate', error);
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
