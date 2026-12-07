import { Copy, Share2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { copyLink, shareLink } from './share-link';

/** The watch link: a QR a spectator scans, the link, Copy and Share. */
export function WatchLinkCard({
  url,
  title,
  className,
}: {
  url: string;
  title: string;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'flex items-center gap-4 rounded-2xl bg-muted/60 p-3',
        className
      )}
    >
      {/* Level M on a small code: it scans from a phone held next to it. */}
      <div className="shrink-0 rounded-xl bg-white p-2">
        <QRCodeSVG
          value={url}
          size={92}
          level="M"
          marginSize={0}
          title="Watch link QR code"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="text-base font-semibold">Watch link</h3>
        <p className="text-sm text-muted-foreground">
          Anyone with it sees the live score.
        </p>
        <p className="truncate font-medium select-all">
          {url.replace(/^https?:\/\//, '')}
        </p>
        <div className="mt-1 flex gap-2">
          <Button
            variant="secondary"
            className="h-10 gap-2 rounded-xl"
            onClick={() => void copyLink(url, 'Watch link')}
          >
            <Copy />
            Copy
          </Button>
          <Button
            variant="secondary"
            className="h-10 gap-2 rounded-xl"
            onClick={() => void shareLink(url, title)}
          >
            <Share2 />
            Share
          </Button>
        </div>
      </div>
    </section>
  );
}
