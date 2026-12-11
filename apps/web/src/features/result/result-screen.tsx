import { matchUrls } from '@sb/sync';
import { bestOfFor, gameSheets, MAX_GAMES_TO_WIN, unitNoun } from '@sb/engine';
import { useMatchRow } from '@sb/sync/react';
import { Link } from '@tanstack/react-router';
import {
  ListPlus,
  Plus,
  Repeat2,
  Settings2,
  Share2,
  Undo2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { SheetCard } from '@/features/control/rally-sheet-card';
import { MatchBackButton } from '@/features/match/match-back-button';
import { MatchSheet } from '@/features/match/match-sheet';
import { shareLink } from '@/features/match/share-link';
import { ScoreCard } from '@/features/viewer/score-card';
import { useMatchView } from '@sb/app';
import { ResultTitle } from './result-title';
import { publicOrigin } from '@/lib/native';
import { cn } from '@/lib/utils';

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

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
  const { format, updateFormat, isEnded } = useMatchRow(matchId);
  // Stopped before anyone won (ended, not over): no game is still in play.
  const finalState =
    isEnded && !state.matchOver ? { ...state, matchOver: true } : state;
  // One more game to win: the engine reworks the score from the log, so a
  // one-game match carries on as game 2 of a best of 3.
  // Not a typed-in result: it has no rallies, so its last game would reopen
  // as a game still in play.
  const isTyped = events.some(
    (event) =>
      event.type === 'score.correct' &&
      (event as { reason?: string }).reason === 'typed'
  );
  // A typed result has no rallies to go back to; an early end (retirement,
  // walkover) stays the end.
  const backToCourt = isTyped ? undefined : onBackToCourt;
  const canPlayOn =
    !!backToCourt &&
    state.endReason === 'normal' &&
    format.gamesToWin < MAX_GAMES_TO_WIN;
  const playOn = async () => {
    try {
      await updateFormat({ gamesToWin: format.gamesToWin + 1 });
      backToCourt?.();
    } catch (error: unknown) {
      console.warn('[result] play on', error);
      toast.error("Couldn't change the match length");
    }
  };
  // Rematch is for the same session: a match from another day offers New
  // match instead.
  const [today] = useState(() => new Date());
  const lastPlayed = events.reduce(
    (latest, event) => Math.max(latest, event.ts),
    0
  );
  const isToday = !lastPlayed || isSameDay(new Date(lastPlayed), today);
  const hub = matchUrls(publicOrigin(), matchId).hub;
  const title = `${who.team('A')} v ${who.team('B')}`;

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-safe-or-4 pt-safe-or-4 pb-safe-or-6">
        <header className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1">
            <MatchBackButton matchId={matchId} />
            <span className="inline-flex h-10 items-center rounded-full bg-muted px-4 text-[15px] font-semibold">
              Final
            </span>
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
          state={finalState}
          sport={sport}
          unit={unitNoun(config)}
          names={{ A: who.team('A'), B: who.team('B') }}
          current={{ A: view.scores.a, B: view.scores.b }}
        />
        <div className={cn('grid gap-3', isToday && 'grid-cols-2')}>
          {isToday && (
            <Button
              className="h-14 gap-2 rounded-2xl text-base"
              render={<Link to="/new" search={{ rematch: matchId }} />}
            >
              <Repeat2 className="size-5" />
              Rematch
            </Button>
          )}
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
            render={<Link to="/new" />}
          >
            <Plus />
            New match
          </Button>
          {canPlayOn && (
            <Button
              variant="ghost"
              className="h-11 gap-2"
              onClick={() => void playOn()}
            >
              <ListPlus />
              Make it best of {bestOfFor(format.gamesToWin + 1)}
            </Button>
          )}
          {backToCourt && (
            <Button
              variant="ghost"
              className="h-11 gap-2"
              onClick={backToCourt}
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
