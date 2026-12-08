import { matchDescription } from '@sb/engine';
import { matchUrls } from '@sb/sync';
import type { ThemeSurface } from '@sb/themes-react';
import { getTheme } from '@sb/themes-react';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { useNavigate } from '@tanstack/react-router';
import {
  Film,
  ListChecks,
  Palette,
  Pencil,
  Settings2,
  Trash2,
  Tv,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import { publicOrigin } from '@/lib/native';
import { sportIdFromPreset, sportLabel } from '@/lib/sports';
import { useAuthStore } from '@/stores/auth';
import { DeleteMatchDialog } from './delete-match-dialog';
import { FormatSheet } from './format-sheet';
import { HandOverRow } from './hand-over-row';
import { LookTiles } from './look-tiles';
import { ObsRow } from './obs-row';
import { QrDialog, type QrTarget } from './qr-dialog';
import { SettingsSheet } from './settings-sheet';
import { ROW_ACTION, SheetRow } from './sheet-row';
import { OverlayPreview } from './overlay-preview';
import { SectionLabel } from './section-label';
import { ThemePickerDialog } from './theme-picker-dialog';

type Dialog = 'qr' | 'settings' | 'format' | 'themes' | 'delete' | null;

/**
 * Everything about a match beside the court, in three groups: showing the
 * score (TV, OBS with its look and permanent URL), scoring (handing it to
 * another phone, timeouts and cards) and the match itself (looks, names,
 * format, delete). The watch link is Share, in the header. A sheet over the
 * court on phones, the console's right-hand panel on desktop.
 */
export function MatchPanel({
  matchId,
  onEvents,
  place = 'sheet',
}: {
  matchId: string;
  /** Timeouts, cards and early ends, on the scorer's device. */
  onEvents?: () => void;
  /** The desktop console has room for the live overlay in the OBS card;
   *  the phone sheet, card-coloured itself, puts its cards on the page
   *  colour. */
  place?: 'console' | 'sheet';
}) {
  const navigate = useNavigate();
  const row = useMatchRow(matchId);
  const { state, config, events } = useMatchState(matchId);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const isAdmin = useAuthStore((s) => s.role === 'admin');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [qr, setQr] = useState<QrTarget | null>(null);
  const urls = matchUrls(publicOrigin(), matchId);
  const { access, meta, theme } = row;
  const close = (open: boolean) => !open && setDialog(null);
  const showQr = (target: QrTarget) => {
    setQr(target);
    setDialog('qr');
  };
  const pickTheme = (surface: ThemeSurface, id: string) =>
    void row.updateTheme({ [surface]: id }).catch((error: unknown) => {
      console.warn('[match] theme', error);
      toast.error("Couldn't change the look");
    });

  const isRenderable = state.matchOver && isAdmin;
  const hasPreview = place === 'console';
  const card = cn('rounded-2xl px-4', hasPreview ? 'bg-card' : 'bg-background');

  return (
    <div className="flex flex-col gap-6">
      <Group label="Show the score">
        <ul className={card}>
          <SheetRow
            icon={<Tv />}
            title="TV scoreboard"
            hint="Open on a screen at the venue"
            action={
              // window.open, not a link: in an installed PWA a _blank link
              // can open inside the app window with no way back.
              <Button
                variant="secondary"
                className={ROW_ACTION}
                onClick={() =>
                  window.open(urls.scoreboard, '_blank', 'noopener')
                }
              >
                Open
              </Button>
            }
          >
            <Button
              variant="link"
              size="sm"
              className="h-8 px-0 text-muted-foreground"
              onClick={() =>
                showQr({
                  url: urls.scoreboard,
                  title: 'TV scoreboard',
                  description:
                    'Scan from a TV or tablet to show the live scoreboard.',
                })
              }
            >
              Show its QR code
            </Button>
          </SheetRow>
        </ul>
        <div className={card}>
          <ObsRow
            matchId={matchId}
            overlayUrl={urls.overlay}
            overlayThemeName={getTheme(theme.overlay, 'overlay').manifest.name}
            onShowQr={showQr}
          >
            {hasPreview && <OverlayPreview matchId={matchId} />}
            {access.canEditMatch && (
              <LookTiles
                surface="overlay"
                value={getTheme(theme.overlay, 'overlay').manifest.id}
                onPick={(id) => pickTheme('overlay', id)}
              />
            )}
          </ObsRow>
        </div>
      </Group>

      {(access.isOwner || onEvents) && (
        <Group label="Scoring">
          <ul className={card}>
            {access.isOwner && (
              <HandOverRow matchId={matchId} onShowQr={showQr} />
            )}
            {onEvents && (
              <SheetRow
                icon={<ListChecks />}
                title="Timeouts, cards and more"
                hint="Retirement, walkover, suspension"
                onClick={onEvents}
              />
            )}
          </ul>
        </Group>
      )}

      {(access.canEditMatch || isRenderable) && (
        <Group label="Match">
          <ul className={card}>
            {access.canEditMatch && (
              <>
                <SheetRow
                  icon={<Palette />}
                  title="All looks"
                  hint={`TV: ${getTheme(theme.scoreboard, 'scoreboard').manifest.name}`}
                  onClick={() => setDialog('themes')}
                />
                <SheetRow
                  icon={<Pencil />}
                  title="Players and event"
                  hint="Names, event, round and court"
                  onClick={() => setDialog('settings')}
                />
                <SheetRow
                  icon={<Settings2 />}
                  title="Format"
                  hint={matchDescription(
                    sportLabel(sportIdFromPreset(row.format.preset)),
                    meta.isDoubles,
                    config
                  )}
                  onClick={() => setDialog('format')}
                />
              </>
            )}
            {isRenderable && (
              <SheetRow
                icon={<Film />}
                title="Render video"
                hint="Beta: the score over your recording"
                onClick={() =>
                  void navigate({
                    to: '/m/$id/render',
                    params: { id: matchId },
                  })
                }
              />
            )}
            {access.canEditMatch && (
              <SheetRow
                icon={<Trash2 />}
                title="Delete match"
                hint="Removes it for everyone"
                isDestructive
                onClick={() => setDialog('delete')}
              />
            )}
          </ul>
        </Group>
      )}

      <QrDialog open={dialog === 'qr'} onOpenChange={close} target={qr} />
      <ThemePickerDialog
        open={dialog === 'themes'}
        onOpenChange={close}
        value={theme}
        onPick={pickTheme}
      />
      <SettingsSheet
        matchId={matchId}
        open={dialog === 'settings'}
        onOpenChange={close}
      />
      <FormatSheet
        matchId={matchId}
        open={dialog === 'format'}
        onOpenChange={close}
        scoringLockedTo={
          events.some((e) => e.type === 'point') ? config.scoring : undefined
        }
      />
      <DeleteMatchDialog
        matchId={matchId}
        matchLabel={
          [meta.teamNames.a, meta.teamNames.b].every(Boolean)
            ? `${meta.teamNames.a} vs ${meta.teamNames.b}`
            : undefined
        }
        open={dialog === 'delete'}
        onOpenChange={close}
        onDeleted={() =>
          void navigate({
            to: '/',
            search: userId ? { history: 1 } : {},
            replace: true,
          })
        }
      />
    </div>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section>
      <SectionLabel>{label}</SectionLabel>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}
