import { matchDescription } from '@sb/engine';
import { matchUrls } from '@sb/sync';
import type { ThemeSurface } from '@sb/themes-react';
import { getTheme } from '@sb/themes-react';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { useNavigate } from '@tanstack/react-router';
import {
  ArrowLeftRight,
  Film,
  ListChecks,
  Pencil,
  PencilLine,
  QrCode,
  Settings2,
  Share2,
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
import { type CourtColorPick, CourtColorRow } from './court-color-row';
import { DeleteMatchDialog } from './delete-match-dialog';
import { FormatSheet } from './format-sheet';
import { HandOverRow } from './hand-over-row';
import { ObsCard } from './obs-card';
import { QrDialog, type QrTarget } from './qr-dialog';
import { SettingsSheet } from './settings-sheet';
import { ShareDialog } from './share-dialog';
import { SectionLabel } from './section-label';
import { ROW_ACTION, SheetRow } from './sheet-row';
import { CARD_LINK, SurfaceCard } from './surface-card';

type Dialog = 'share' | 'qr' | 'settings' | 'format' | 'delete' | null;

/**
 * Everything about a match beside the court, in three groups: showing the
 * score (the watch link, then the TV and OBS, each with its preview and
 * look), scoring (correction, timeouts and cards on phones and tablets;
 * handing it to another phone), the match itself (names, format, delete)
 * and this device's court colour. A sheet over the court on phones,
 * the console's right-hand panel on desktop.
 */
export function MatchPanel({
  matchId,
  onCorrect,
  onEvents,
  onChangeEnds,
  courtColor,
  place = 'sheet',
}: {
  matchId: string;
  /** Score correction, on the scorer's phone or tablet (desktop has it by
   *  the court). */
  onCorrect?: () => void;
  /** Timeouts, cards and early ends, likewise. */
  onEvents?: () => void;
  /** Change ends at any time: the court offers it only when the rules
   *  call for it. */
  onChangeEnds?: () => void;
  /** This device's mat colour, on the scoring court. */
  courtColor?: CourtColorPick;
  /** The phone sheet, card-coloured itself, puts its cards on the page
   *  colour; the desktop console puts them on card colour. */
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
  const card = cn(
    'rounded-2xl px-4',
    place === 'console' ? 'bg-card' : 'bg-background'
  );
  // The looks are the owner's to pick; anyone may preview.
  const lookOf = (surface: ThemeSurface) =>
    access.canEditMatch
      ? {
          value: getTheme(theme[surface], surface).manifest.id,
          onPick: (id: string) => pickTheme(surface, id),
        }
      : undefined;

  return (
    <div className="flex flex-col gap-6">
      <Group label="Show the score">
        <ul className={card}>
          <SheetRow
            icon={<Share2 />}
            title="Watch link"
            hint="Anyone with it follows the live score"
            action={
              <Button
                variant="secondary"
                className={ROW_ACTION}
                onClick={() => setDialog('share')}
              >
                Share
              </Button>
            }
          />
        </ul>
        <div className={card}>
          <SurfaceCard
            matchId={matchId}
            surface="scoreboard"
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
            links={
              <Button
                variant="link"
                size="sm"
                className={CARD_LINK}
                onClick={() =>
                  showQr({
                    url: urls.scoreboard,
                    title: 'TV scoreboard',
                    description:
                      'Scan from a TV or tablet to show the live scoreboard.',
                  })
                }
              >
                <QrCode />
                Show its QR code
              </Button>
            }
            look={lookOf('scoreboard')}
          />
        </div>
        <div className={card}>
          <ObsCard
            matchId={matchId}
            overlayUrl={urls.overlay}
            overlayThemeName={getTheme(theme.overlay, 'overlay').manifest.name}
            look={lookOf('overlay')}
            onShowQr={showQr}
          />
        </div>
      </Group>

      {(onCorrect || onEvents || onChangeEnds || access.isOwner) && (
        <Group label="Scoring">
          <ul className={card}>
            {onCorrect && (
              <SheetRow
                icon={<PencilLine />}
                title="Correct score"
                hint="Set the games and points by hand"
                onClick={onCorrect}
              />
            )}
            {onEvents && (
              <SheetRow
                icon={<ListChecks />}
                title="Timeouts, cards and more"
                hint="Retirement, walkover, suspension"
                onClick={onEvents}
              />
            )}
            {onChangeEnds && (
              <SheetRow
                icon={<ArrowLeftRight />}
                title="Change ends"
                hint="Swap the teams' ends on the court"
                onClick={onChangeEnds}
              />
            )}
            {access.isOwner && (
              <HandOverRow matchId={matchId} onShowQr={showQr} />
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

      {courtColor && (
        <Group label="This device">
          <ul className={card}>
            <CourtColorRow {...courtColor} />
          </ul>
        </Group>
      )}

      <ShareDialog
        matchId={matchId}
        title={`${row.names.teamNames.a} v ${row.names.teamNames.b}`}
        open={dialog === 'share'}
        onOpenChange={close}
      />
      <QrDialog open={dialog === 'qr'} onOpenChange={close} target={qr} />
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
