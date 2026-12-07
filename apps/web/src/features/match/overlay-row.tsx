import { Link, useNavigate } from '@tanstack/react-router';
import { Check, Infinity as InfinityIcon, Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/toast';
import { useClipboard } from '@/hooks/use-clipboard';
import { dynamicUrls } from '@/lib/match-urls';
import { publicOrigin } from '@/lib/native';
import { HubRow } from './hub-row';
import type { QrTarget } from './qr-dialog';
import { usePutOnAir } from './use-put-on-air';

/** The per-match overlay URL, and the permanent OBS URL that follows whichever match is on air. */
export function OverlayRow({
  matchId,
  overlayUrl,
  overlayThemeName,
  onShowQr,
}: {
  matchId: string;
  overlayUrl: string;
  overlayThemeName: string;
  onShowQr: (target: QrTarget) => void;
}) {
  const { copy } = useClipboard();
  const onCopy = async () => {
    if (await copy(overlayUrl)) toast.success('Overlay URL copied');
    else toast.error("Couldn't copy the overlay URL");
  };
  return (
    <HubRow
      icon={<Radio />}
      title="Stream overlay"
      hint="Paste into an OBS browser source"
      actions={
        <Button variant="secondary" size="sm" onClick={() => void onCopy()}>
          Copy URL
        </Button>
      }
    >
      <OnAirSlot
        matchId={matchId}
        overlayThemeName={overlayThemeName}
        onShowQr={onShowQr}
      />
    </HubRow>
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
  const navigate = useNavigate();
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
        className="flex items-center gap-2 text-xs text-fg-muted hover:text-foreground"
      >
        <InfinityIcon className="size-3.5 shrink-0" />
        <span>
          Doing this every match?{' '}
          <span className="underline underline-offset-2">
            Sign in for a permanent URL
          </span>
        </span>
      </Link>
    );
  }

  if (onAir) {
    return (
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-xs">
          <Check className="size-4 shrink-0 text-primary" />
          <span className="truncate">
            <span className="font-semibold">Showing on {onAir.name}</span>
            <span className="text-fg-muted"> · {overlayThemeName} theme</span>
          </span>
        </span>
        <Button
          variant="link"
          size="sm"
          onClick={() =>
            void navigate({ to: '/d/$id', params: { id: onAir.id } })
          }
        >
          Manage
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0 text-xs text-fg-muted">
        One URL in OBS, always showing the match you pick.
      </span>
      {urls.length < 2 ? (
        <Button size="sm" onClick={() => void putOnAir()}>
          Put on air
        </Button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button size="sm" />}>
            Put on air
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {urls.map((url) => (
              <DropdownMenuItem
                key={url.id}
                onSelect={() => void putOnAir(url.id)}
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
