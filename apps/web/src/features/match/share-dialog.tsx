import { bareUrl, matchUrls } from '@sb/sync';
import { Copy, Share2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { isNative, publicOrigin } from '@/lib/native';
import { cn } from '@/lib/utils';
import { copyLink, shareLink } from './share-link';

/** The watch link: its QR, Copy, and the system share sheet where there
 *  is one (always in the app). The link only watches; scoring needs a key.
 *  A bottom sheet on phones. */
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
  const canShare = isNative || typeof navigator.share === 'function';
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Share the live score"
      description="Anyone with this link can watch. Nobody can score with it."
      className="sm:max-w-sm"
    >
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
          {bareUrl(urls.hub)}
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
    </ResponsiveDialog>
  );
}
