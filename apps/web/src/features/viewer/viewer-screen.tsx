import { unitNoun } from '@sb/engine';
import { Share2, Smartphone, Tv } from 'lucide-react';
import { GetTheApp } from '@/components/get-the-app';
import { Button } from '@/components/ui/button';
import { RallySheetCard } from '@/features/control/rally-sheet-card';
import { TeamsHeading } from '@/features/control/scoring-chrome';
import { shareLink } from '@/features/match/share-link';
import { matchUrls } from '@/lib/match-urls';
import { isNative, publicOrigin } from '@/lib/native';
import { ScoreCard } from './score-card';
import { useMatchView } from './use-match-view';
import { ViewerCourt } from './viewer-court';

/**
 * /m/$id for everyone but the scorer: the live score, who serves to whom on
 * a small court, the rally sheet, and links to a TV and to share. Read only.
 */
export function ViewerScreen({
  matchId,
  onScoreHere,
}: {
  matchId: string;
  /** Present when this device may score: switches it to the court. */
  onScoreHere?: () => void;
}) {
  const view = useMatchView(matchId);
  const { match, who, sport } = view;
  const { state, config, events, loaded, preset } = match;
  if (!loaded) {
    return <div className="fixed inset-0 bg-background" aria-busy="true" />;
  }
  const urls = matchUrls(publicOrigin(), matchId);
  const unit = unitNoun(config);
  const hasStarted = events.some((e) => e.type === 'point');
  const title = `${who.team('A')} v ${who.team('B')}`;

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-safe-or-4 pt-safe-or-4 pb-safe-or-6">
        <header className="flex items-center justify-between gap-3">
          <span className="inline-flex h-10 items-center gap-2 rounded-full bg-muted px-4 text-[15px] font-semibold">
            {hasStarted && (
              <span
                className="size-2 rounded-full bg-live"
                aria-hidden="true"
              />
            )}
            {hasStarted
              ? `Live, ${unit} ${state.games.length}`
              : 'Not started yet'}
          </span>
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11 rounded-full"
            aria-label="Share link"
            onClick={() => void shareLink(urls.hub, title)}
          >
            <Share2 />
          </Button>
        </header>
        <div>
          <TeamsHeading
            a={who.team('A')}
            b={who.team('B')}
            className="text-[clamp(1.75rem,8vw,2.75rem)] leading-tight whitespace-normal"
          />
          <p className="mt-1 text-[17px] text-muted-foreground">
            {view.description}
            {view.courtLabel && ` ${view.courtLabel}.`}
          </p>
        </div>
        <ScoreCard
          state={state}
          sport={sport}
          unit={unit}
          names={{ A: who.team('A'), B: who.team('B') }}
          current={{ A: view.scores.a, B: view.scores.b }}
        />
        <ViewerCourt view={view} state={state} />
        {hasStarted && (
          <RallySheetCard
            events={events}
            reduce={preset.reducer}
            config={config}
            names={who}
          />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            className="h-14 gap-2 rounded-2xl text-base"
            onClick={() => window.open(urls.scoreboard, '_blank', 'noopener')}
          >
            <Tv className="size-5" />
            Show on a TV
          </Button>
          <Button
            variant="secondary"
            className="h-14 gap-2 rounded-2xl text-base"
            onClick={() => void shareLink(urls.hub, title)}
          >
            <Share2 className="size-5" />
            Share link
          </Button>
        </div>
        {onScoreHere && (
          <Button
            variant="outline"
            className="h-12 gap-2 rounded-2xl text-base"
            onClick={onScoreHere}
          >
            <Smartphone className="size-5" />
            Score on this device
          </Button>
        )}
        <footer className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
          <p>View only. The scorer's phone updates this live.</p>
          {!isNative && (
            <div className="flex flex-col items-center gap-2">
              <span>Get the app</span>
              <GetTheApp />
            </div>
          )}
        </footer>
      </main>
    </div>
  );
}
