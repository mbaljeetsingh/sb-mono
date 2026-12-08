import { matchUrls } from '@sb/sync';
import { Copy, Share2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { publicOrigin } from '@/lib/native';
import { cn } from '@/lib/utils';
import { copyLink, shareLink } from './share-link';

/** The watch link: its QR, Copy, and the system share sheet where there
 *  is one. The link only watches; scoring needs a key. */
export function ShareDialog({
  matchId,
  title,
  open,
  onOpenChange,
}: {
  matchId: string;
  /** "Asha v Bina", for the share sheet. */
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const urls = matchUrls(publicOrigin(), matchId);
  const canShare = typeof navigator.share === 'function';
  return (
    <Dialog open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Share the live score</DialogTitle>
          <DialogDescription>
            Anyone with this link can watch. Nobody can score with it.
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-w-0 flex-col items-center gap-4">
          <div className="rounded-xl bg-white p-3">
            <QRCodeSVG
              value={urls.hub}
              size={200}
              level="M"
              marginSize={0}
              title="Watch link QR code"
            />
          </div>
          <p className="w-full truncate rounded-xl bg-muted px-3 py-2.5 text-sm font-medium select-all">
            {urls.hub.replace(/^https?:\/\//, '')}
          </p>
          <div className="grid w-full grid-cols-2 gap-2">
            <Button
              variant="secondary"
              className={cn('h-11 gap-2', !canShare && 'col-span-2')}
              onClick={() => void copyLink(urls.hub, 'Watch link')}
            >
              <Copy />
              Copy
            </Button>
            {canShare && (
              <Button
                className="h-11 gap-2"
                onClick={() => void shareLink(urls.hub, title)}
              >
                <Share2 />
                Share…
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
