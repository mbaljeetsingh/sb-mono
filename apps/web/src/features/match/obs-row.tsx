import { dynamicUrls } from '@sb/sync';
import { Link } from '@tanstack/react-router';
import { Cast, Check, Infinity as InfinityIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { publicOrigin } from '@/lib/native';
import type { QrTarget } from './qr-dialog';
import { copyLink } from './share-link';
import { ROW_ACTION, SheetRow } from './sheet-row';
import { usePutOnAir } from './use-put-on-air';

/** The per-match overlay URL, then `children` (the preview and looks) at
 *  full width, then the permanent OBS URL that follows whichever match is
 *  on air (it was the /d/$id bind page). */
export function ObsRow({
  matchId,
  overlayUrl,
  overlayThemeName,
  onShowQr,
  children,
}: {
  matchId: string;
  overlayUrl: string;
  overlayThemeName: string;
  onShowQr: (target: QrTarget) => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 pb-3">
      <ul>
        <SheetRow
          icon={<Cast />}
          title="Stream (OBS)"
          hint="Paste into a browser source"
          action={
            <Button
              variant="secondary"
              className={ROW_ACTION}
              onClick={() => void copyLink(overlayUrl, 'Overlay URL')}
            >
              Copy URL
            </Button>
          }
        />
      </ul>
      {children}
      <OnAirSlot
        matchId={matchId}
        overlayThemeName={overlayThemeName}
        onShowQr={onShowQr}
      />
    </div>
  );
}

// One slot, three states: the pitch signed out, the binding when this match
// is on air, the send action otherwise.
function OnAirSlot({
  matchId,
  overlayThemeName,
  onShowQr,
}: {
  matchId: string;
  overlayThemeName: string;
  onShowQr: (target: QrTarget) => void;
}) {
  const { isSignedIn, urls, onAir, putOnAir } = usePutOnAir(
    matchId,
    (created) =>
      onShowQr({
        url: dynamicUrls(publicOrigin(), created.id).overlay,
        title: 'Permanent OBS URL',
        description:
          'Paste this into an OBS browser source once. After that, put any match on air from its page and OBS follows.',
      })
  );

  if (!isSignedIn) {
    return (
      <Link
        to="/auth/signin"
        search={{ redirect: `/m/${matchId}` }}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <InfinityIcon className="size-4 shrink-0" />
        <span>
          Every match?{' '}
          <span className="underline underline-offset-2">
            Sign in for one permanent OBS URL
          </span>
        </span>
      </Link>
    );
  }

  if (onAir) {
    return (
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm">
          <Check className="size-4 shrink-0 text-success" />
          <span className="truncate">
            <span className="font-semibold">On air on {onAir.name}</span>
            <span className="text-muted-foreground"> · {overlayThemeName}</span>
          </span>
        </span>
        <Button variant="link" size="sm" render={<Link to="/profile" />}>
          Manage
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0 text-sm text-muted-foreground">
        Or send it to your permanent OBS URL.
      </span>
      {urls.length < 2 ? (
        <Button
          variant="outline"
          className="h-10 rounded-xl"
          onClick={() => void putOnAir()}
        >
          Put on air
        </Button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" className="h-10 rounded-xl" />}
          >
            Put on air
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {urls.map((url) => (
              <DropdownMenuItem
                key={url.id}
                onClick={() => void putOnAir(url.id)}
              >
                {url.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
