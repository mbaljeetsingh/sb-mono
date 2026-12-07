import { unitNoun } from '@sb/engine';
import { Link } from '@tanstack/react-router';
import { Plus, Repeat2, Settings2, Share2, Undo2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { SheetCard } from '@/features/control/rally-sheet-card';
import { MatchSheet } from '@/features/match/match-sheet';
import { shareLink } from '@/features/match/share-link';
import { ScoreCard } from '@/features/viewer/score-card';
import { useMatchView } from '@/features/viewer/use-match-view';
import { matchUrls } from '@/lib/match-urls';
import { publicOrigin } from '@/lib/native';
import { gameSheets } from './game-sheets';
import { ResultTitle } from './result-title';

/**
 * /m/$id once the match is over (it was /saved): who won, the games, the
 * score sheet of every game from the event log, then Rematch and Share.
 */
export function ResultScreen({
  matchId,
  onBackToCourt,
}: {
  matchId: string;
  /** The scoring device: back to the court, to undo or correct. */
  onBackToCourt?: () => void;
}) {
  const view = useMatchView(matchId);
  const { match, who, sport } = view;
  const { state, config, events, preset } = match;
  const [isSheetOpen, setSheetOpen] = useState(false);
  const sheets = useMemo(
    () => gameSheets(events, preset.reducer, config, who),
    [events, preset.reducer, config, who]
  );
  const hub = matchUrls(publicOrigin(), matchId).hub;
  const title = `${who.team('A')} v ${who.team('B')}`;

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-safe-or-4 pt-safe-or-4 pb-safe-or-6">
        <header className="flex items-center justify-between gap-3">
          <span className="inline-flex h-10 items-center rounded-full bg-muted px-4 text-[15px] font-semibold">
            Final
          </span>
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11 rounded-full"
            aria-label="Match settings and links"
            onClick={() => setSheetOpen(true)}
          >
            <Settings2 />
          </Button>
        </header>
        <ResultTitle view={view} state={state} />
        <ScoreCard
          state={state}
          sport={sport}
          unit={unitNoun(config)}
          names={{ A: who.team('A'), B: who.team('B') }}
          current={{ A: view.scores.a, B: view.scores.b }}
        />
        <div className="grid grid-cols-2 gap-3">
          <Button
            className="h-14 gap-2 rounded-2xl text-base"
            render={<Link to="/" search={{ rematch: matchId }} />}
          >
            <Repeat2 className="size-5" />
            Rematch
          </Button>
          <Button
            variant="secondary"
            className="h-14 gap-2 rounded-2xl text-base"
            onClick={() => void shareLink(hub, title)}
          >
            <Share2 className="size-5" />
            Share result
          </Button>
        </div>
        {sheets.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Match record</h2>
            {sheets.map((sheet) => (
              <SheetCard key={sheet.title} sheet={sheet} />
            ))}
          </section>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="ghost"
            className="h-11 gap-2"
            render={<Link to="/" />}
          >
            <Plus />
            New match
          </Button>
          {onBackToCourt && (
            <Button
              variant="ghost"
              className="h-11 gap-2"
              onClick={onBackToCourt}
            >
              <Undo2 />
              Back to the court
            </Button>
          )}
        </div>
      </main>
      <MatchSheet
        matchId={matchId}
        open={isSheetOpen}
        onOpenChange={setSheetOpen}
      />
    </div>
  );
}
