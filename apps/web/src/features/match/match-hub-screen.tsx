import type { ThemeSurface } from '@sb/themes-react';
import { getTheme } from '@sb/themes-react';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { useNavigate } from '@tanstack/react-router';
import { Film, QrCode, Settings, Tv } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { matchUrls } from '@/lib/match-urls';
import { publicOrigin } from '@/lib/native';
import { useAuthStore } from '@/stores/auth';
import { HubRow } from './hub-row';
import { MatchHeroCard } from './match-hero-card';
import { MatchNotFoundScreen } from './match-not-found-screen';
import { OverlayRow } from './overlay-row';
import { QrDialog, type QrTarget } from './qr-dialog';
import { ScoreRow } from './score-row';
import { SectionLabel } from './section-label';
import { SettingsSheet } from './settings-sheet';
import { LookAndFeelCard, ThemePickerDialog } from './theme-picker-dialog';

/** /m/$id: the live score, and every way to show or score this match elsewhere. */
export function MatchHubScreen({ matchId }: { matchId: string }) {
  const navigate = useNavigate();
  const match = useMatchRow(matchId);
  const { state } = useMatchState(matchId);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const isAdmin = useAuthStore((s) => s.role === 'admin');
  const [qr, setQr] = useState<QrTarget | null>(null);
  const [isQrOpen, setQrOpen] = useState(false);
  const [isSettingsOpen, setSettingsOpen] = useState(false);
  const [isThemeOpen, setThemeOpen] = useState(false);

  // Deleting from this page navigates away; don't flash the 404 first.
  if (match.status === 'missing' || (match.deleted && !isSettingsOpen)) {
    return (
      <MatchNotFoundScreen reason={match.deleted ? 'deleted' : 'bad'} inShell />
    );
  }
  if (!match.loaded) return <div className="min-h-[60svh]" aria-busy="true" />;

  const urls = matchUrls(publicOrigin(), matchId);
  const { teamNames } = match.names;
  const showQr = (target: QrTarget) => {
    setQr(target);
    setQrOpen(true);
  };
  const pickTheme = (surface: ThemeSurface, id: string) =>
    match.updateTheme({ [surface]: id }).catch((error: unknown) => {
      console.warn('[hub] theme', error);
      toast.error("Couldn't change the theme");
    });

  return (
    // Same width as /matches: wider and the two scores drift too far apart
    // to read in one glance.
    <div className="mx-auto w-full max-w-3xl pb-8 font-sans">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
        <h1 className="min-w-0 truncate text-[15px] font-semibold">
          {teamNames.a} vs {teamNames.b}
        </h1>
        <div className="flex items-center gap-1">
          {state.matchOver && isAdmin && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Render video (beta)"
              onClick={() =>
                void navigate({ to: '/m/$id/render', params: { id: matchId } })
              }
            >
              <Film />
            </Button>
          )}
          {match.access.canEditMatch && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Match settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings />
            </Button>
          )}
        </div>
      </div>

      <div className="px-4 pt-2 pb-4">
        <MatchHeroCard
          state={state}
          format={match.format}
          teamNames={teamNames}
        />
      </div>

      <section className="px-4 pb-4">
        <SectionLabel>This match, anywhere</SectionLabel>
        <div className="flex flex-col gap-2">
          <ScoreRow matchId={matchId} onShowQr={showQr} />
          <OverlayRow
            matchId={matchId}
            overlayUrl={urls.overlay}
            overlayThemeName={
              getTheme(match.theme.overlay, 'overlay').manifest.name
            }
            onShowQr={showQr}
          />
          <HubRow
            icon={<Tv />}
            title="Venue TV"
            hint="Scan from a TV or tablet, or open here"
            actions={
              <>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Show Scoreboard URL as QR code"
                  onClick={() =>
                    showQr({
                      url: urls.scoreboard,
                      title: 'Scoreboard',
                      description:
                        'Scan from a TV or second screen to show the live scoreboard.',
                    })
                  }
                >
                  <QrCode />
                </Button>
                {/* window.open, not a link: in an installed PWA a _blank link
                    can open inside the app window with no way back. */}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    window.open(urls.scoreboard, '_blank', 'noopener')
                  }
                >
                  Open
                </Button>
              </>
            }
          />
        </div>
      </section>

      <div className="px-4 pb-4">
        <LookAndFeelCard
          value={match.theme}
          onOpen={() => setThemeOpen(true)}
        />
      </div>

      <ThemePickerDialog
        open={isThemeOpen}
        onOpenChange={setThemeOpen}
        value={match.theme}
        onPick={(surface, id) => void pickTheme(surface, id)}
      />
      <QrDialog open={isQrOpen} onOpenChange={setQrOpen} target={qr} />
      <SettingsSheet
        matchId={matchId}
        open={isSettingsOpen}
        onOpenChange={setSettingsOpen}
        onDeleted={() => void navigate({ to: userId ? '/matches' : '/' })}
      />
    </div>
  );
}
