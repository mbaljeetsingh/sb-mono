import { isTypedLog, matchDescription, type SideId } from '@sb/engine';
import { matchUrls } from '@sb/sync';
import { getTheme } from '@sb/themes-react';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import {
  useCanGoBack,
  useLocation,
  useNavigate,
  useRouter,
} from '@tanstack/react-router';
import {
  ArrowLeftRight,
  Film,
  ListChecks,
  Pencil,
  PencilLine,
  Settings2,
  Share2,
  Trash2,
  Tv,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import { sportIdFromPreset, sportLabel } from '@sb/sync';
import { useAuthStore } from '@/stores/auth';
import { type CourtColorPick, CourtColorRow } from './court-color-row';
import { DeleteMatchDialog } from './delete-match-dialog';
import { FormatSheet } from './format-sheet';
import { HandOverRow } from './hand-over-row';
import { ObsCard } from './obs-card';
import { QrDialog, type QrTarget } from './qr-dialog';
import { SettingsSheet } from './settings-sheet';
import { ShareDialog } from './share-dialog';
import { MatchStatsCard } from '@/features/result/match-stats-card';
import { useMatchClub } from './use-match-club';
import { SectionLabel } from './section-label';
import { ROW_ACTION, SheetRow } from './sheet-row';
import { publicOrigin } from '@/lib/native';

type Dialog = 'share' | 'qr' | 'settings' | 'format' | 'delete' | null;

/**
 * Everything about a match beside the court, in groups: showing the score
 * (the watch link, which is also the venue TV's board, then OBS with its
 * preview and look), scoring (correction, timeouts and cards on phones and
 * tablets; handing it to another phone), the match itself (names, format, delete)
 * and this device's court colour. A sheet over the court on phones,
 * the console's right-hand panel on desktop. Once the match is over, only
 * what still applies: fixing names, deleting (and the court's own
 * corrections when it was reopened to fix the score). An app admin keeps
 * every option, and renders a video of a match scored live.
 */
export function MatchPanel({
  matchId,
  onCorrect,
  onEvents,
  onChangeEnds,
  onWatch,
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
  /** Switch this screen to what the audience sees, on the scorer's court. */
  onWatch?: () => void;
  /** This device's mat colour, on the scoring court. */
  courtColor?: CourtColorPick;
  /** The phone sheet, card-coloured itself, puts its cards on the page
   *  colour; the desktop console puts them on card colour. */
  place?: 'console' | 'sheet';
}) {
  const navigate = useNavigate();
  const row = useMatchRow(matchId);
  const clubId = useMatchClub(matchId);
  const { state, config, events } = useMatchState(matchId);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const fromClub = useLocation({
    select: (location) => location.state.fromClub,
  });
  const canGoBack = useCanGoBack();
  const router = useRouter();
  // Deleted: a club match goes back to its club (to the sheet it was opened
  // from, when it was), any other to History.
  const afterDelete = () => {
    if (clubId && fromClub === clubId && canGoBack) router.history.back();
    else if (clubId) {
      void navigate({ to: '/c/$id', params: { id: clubId }, replace: true });
    } else void navigate({ to: userId ? '/history' : '/new', replace: true });
  };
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
  // As the match page decides it: a typed result stopped early is over too.
  const isTyped = isTypedLog(events);
  // A finished match trims the options to what still applies, except for
  // an admin, who keeps them all.
  const isTrimmed = (state.matchOver || (row.isEnded && isTyped)) && !isAdmin;
  // A typed-in result has no rallies to put over a recording.
  const isRenderable = state.matchOver && isAdmin && !isTyped;
  const card = cn(
    'rounded-2xl px-4',
    place === 'console' ? 'bg-card' : 'bg-background'
  );
  // The look is the owner's to pick; anyone may preview.
  // Live stats: the result page shows them once it's over.
  const hasStats =
    !isTrimmed &&
    events.some(
      (e) => e.type === 'point' || (e.type === 'penalty' && e.card === 'red')
    );
  const { teamNames, players } = row.names;
  const team = (side: SideId) =>
    (side === 'A' ? teamNames.a : teamNames.b)?.trim() || `Team ${side}`;
  const who = {
    team,
    player: (side: SideId, slot: 1 | 2) =>
      players[`${side === 'A' ? 'a' : 'b'}${slot}`]?.trim() || team(side),
  };
  const look = access.canEditMatch
    ? {
        value: getTheme(theme.overlay, 'overlay').manifest.id,
        onPick: (id: string) =>
          void row.updateTheme({ overlay: id }).catch((error: unknown) => {
            console.warn('[match] theme', error);
            toast.error("Couldn't change the look");
          }),
      }
    : undefined;

  return (
    <div className="flex flex-col gap-6">
      {/* Showing the score and handing scoring over are for a match in
          play (an admin keeps them); the result page has Share result. */}
      {!isTrimmed && (
        <Group label="Show the score">
          <ul className={card}>
            <SheetRow
              icon={<Share2 />}
              title="Watch link"
              hint="Follow the live score on a phone, or the venue TV"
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
            {onWatch && (
              <SheetRow
                icon={<Tv />}
                title="Watch here"
                hint="Switch this screen to the venue view"
                action={
                  <Button
                    variant="secondary"
                    className={ROW_ACTION}
                    onClick={onWatch}
                  >
                    Watch
                  </Button>
                }
              />
            )}
          </ul>
          <div className={card}>
            <ObsCard
              matchId={matchId}
              overlayUrl={urls.overlay}
              overlayThemeName={
                getTheme(theme.overlay, 'overlay').manifest.name
              }
              look={look}
              onShowQr={showQr}
            />
          </div>
        </Group>
      )}

      {(onCorrect ||
        onEvents ||
        onChangeEnds ||
        (access.isOwner && !isTrimmed)) && (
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
            {access.isOwner && !isTrimmed && (
              <HandOverRow matchId={matchId} onShowQr={showQr} />
            )}
          </ul>
        </Group>
      )}

      {hasStats && (
        <Group label="Stats">
          <MatchStatsCard
            events={events}
            config={config}
            who={who}
            isDoubles={state.doubles}
            hasTitle={false}
            className={place === 'console' ? 'bg-card' : 'bg-background'}
          />
        </Group>
      )}

      {(access.canEditMatch || isRenderable) && (
        <Group label="Match">
          <ul className={card}>
            {access.canEditMatch && (
              <>
                {/* A club match takes its names from the club's list, so
                    they aren't retyped here; hidden until that's known. */}
                {clubId === null && (
                  <SheetRow
                    icon={<Pencil />}
                    title="Players and event"
                    hint="Names, event, round and court"
                    onClick={() => setDialog('settings')}
                  />
                )}
                {/* After the end a new format could change who won; the
                    result page offers playing on. */}
                {!isTrimmed && (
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
                )}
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
        onDeleted={afterDelete}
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
