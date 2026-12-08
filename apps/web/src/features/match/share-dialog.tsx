import { matchUrls } from '@sb/sync';
import { Copy, Share2, Tv } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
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

/** Share, and the dialog it opens: the watch link with its QR, Copy, the
 *  system share sheet where there is one, and the TV scoreboard here. The
 *  link only watches; scoring needs a key. */
export function ShareButton({
  matchId,
  title,
  isIconOnly = false,
  className,
}: {
  matchId: string;
  /** "Asha v Bina", for the share sheet. */
  title: string;
  isIconOnly?: boolean;
  className?: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const urls = matchUrls(publicOrigin(), matchId);
  const canShare = typeof navigator.share === 'function';
  return (
    <>
      <Button
        variant="secondary"
        size={isIconOnly ? 'icon-lg' : 'default'}
        aria-label={isIconOnly ? 'Share' : undefined}
        aria-haspopup="dialog"
        className={cn(
          isIconOnly
            ? 'size-11 shrink-0 rounded-xl'
            : 'h-11 gap-2 rounded-2xl px-4 text-[15px] font-semibold',
          className
        )}
        onClick={() => setOpen(true)}
      >
        <Share2 className="size-5" />
        {!isIconOnly && 'Share'}
      </Button>
      <Dialog open={isOpen} onOpenChange={(next: boolean) => setOpen(next)}>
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
              {/* window.open, not a link: an installed PWA can open a
                  _blank link inside its own window with no way back. */}
              <Button
                variant="secondary"
                className="col-span-2 h-11 gap-2"
                onClick={() =>
                  window.open(urls.scoreboard, '_blank', 'noopener')
                }
              >
                <Tv />
                Open on this screen
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
