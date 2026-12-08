import type { ThemeSurface } from '@sb/themes-react';
import { Eye, EyeOff } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { LivePreview } from './live-preview';
import { LookTiles } from './look-tiles';
import { SheetRow } from './sheet-row';

/** The quiet text action under a card's row ("Show its QR code"). */
export const CARD_LINK = 'h-8 px-0 text-muted-foreground';

/**
 * One place the score is shown, the TV or OBS: its row and action, then
 * `links` beside Show preview, the live preview once asked for (it renders
 * the whole theme, so it waits), the looks when this device may pick one,
 * then `children`.
 */
export function SurfaceCard({
  matchId,
  surface,
  icon,
  title,
  hint,
  action,
  links,
  look,
  children,
}: {
  matchId: string;
  surface: ThemeSurface;
  icon: ReactNode;
  title: string;
  hint: string;
  action: ReactNode;
  links?: ReactNode;
  look?: { value: string; onPick: (id: string) => void };
  children?: ReactNode;
}) {
  const [isPreviewOpen, setPreviewOpen] = useState(false);
  return (
    <div className="flex flex-col gap-3 pb-3">
      <ul>
        <SheetRow icon={icon} title={title} hint={hint} action={action}>
          <div className="flex flex-wrap gap-x-4">
            <Button
              variant="link"
              size="sm"
              className={CARD_LINK}
              aria-expanded={isPreviewOpen}
              onClick={() => setPreviewOpen((open) => !open)}
            >
              {isPreviewOpen ? <EyeOff /> : <Eye />}
              {isPreviewOpen ? 'Hide preview' : 'Show preview'}
            </Button>
            {links}
          </div>
        </SheetRow>
      </ul>
      {isPreviewOpen && <LivePreview matchId={matchId} surface={surface} />}
      {look && (
        <LookTiles surface={surface} value={look.value} onPick={look.onPick} />
      )}
      {children}
    </div>
  );
}
