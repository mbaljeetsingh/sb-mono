import {
  HomeButton,
  MatchButton,
  PointPill,
  type ScoringView,
  StripTitle,
} from './scoring-chrome';
import { ScoringCourt } from './scoring-court';
import { GamesPill, LivePill } from './strip-pills';
import { UndoButton } from './undo-button';

// Phones. Portrait: the court runs top to bottom, the game strip above it and
// Undo / Match as the bottom bar. Landscape (under 500 px tall): the court
// runs left to right with the team rails outside it, Undo under its left end
// and Match under its right; the game-end guard takes their place.

export function CompactPortraitLayout({ view }: { view: ScoringView }) {
  const { parts, slots, on } = view;
  return (
    <div className="flex h-full flex-col pt-safe px-safe">
      {slots.banner}
      <header className="grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3">
        <span className="flex min-w-0 justify-self-start">
          <GamesPill games={parts.completed} unit={parts.unit} latestOnly />
        </span>
        <StripTitle title={parts.title} badges={slots.badges} />
        <span className="flex items-center justify-self-end">
          <LivePill {...parts.live} />
          <HomeButton matchId={view.matchId} />
        </span>
      </header>
      <ScoringCourt
        court={parts.court}
        orientation="portrait"
        rails={parts.rails}
        showPointInRail
        overlay={slots.overlay}
        className="py-1"
      />
      <footer className="flex shrink-0 flex-col gap-2 px-4 pt-2 pb-safe-or-3">
        {slots.guard ?? (
          <>
            {slots.context}
            <div className="flex gap-2.5">
              {parts.canScore && (
                <UndoButton
                  summary={parts.undo}
                  onUndo={on.undo}
                  onCorrect={on.correct}
                  className="flex-1"
                />
              )}
              <MatchButton
                onClick={on.openMatch}
                className={parts.canScore ? undefined : 'flex-1'}
              />
            </div>
          </>
        )}
      </footer>
    </div>
  );
}

export function CompactLandscapeLayout({ view }: { view: ScoringView }) {
  const { parts, slots, on } = view;
  return (
    <div className="relative flex h-full flex-col px-safe-or-4 pb-safe-or-2">
      {slots.banner}
      <header className="mx-auto flex h-12 w-full max-w-5xl shrink-0 items-center justify-between gap-3 px-12">
        <span className="flex min-w-0 items-center gap-3">
          <GamesPill games={parts.completed} unit={parts.unit} />
          <StripTitle
            title={parts.title}
            badges={slots.badges}
            className="items-start"
          />
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <PointPill pill={parts.pointPill} className="min-w-0" />
          <LivePill {...parts.live} />
          <HomeButton matchId={view.matchId} />
        </span>
      </header>
      <ScoringCourt
        court={parts.court}
        orientation="landscape"
        rails={parts.rails}
        overlay={slots.overlay}
        below={
          slots.guard ? (
            // In the flow, not over the court: the guard is there so the
            // scorer can check the score, so the numerals stay readable.
            <div className="pt-1.5">{slots.guard}</div>
          ) : (
            <div className="flex items-start gap-2 pt-1.5">
              {parts.canScore && (
                <UndoButton
                  summary={parts.undo}
                  onUndo={on.undo}
                  onCorrect={on.correct}
                  className="w-[46%] max-w-96"
                />
              )}
              <div className="flex min-w-0 flex-1 justify-center">
                {slots.context}
              </div>
              <MatchButton onClick={on.openMatch} />
            </div>
          )
        }
      />
    </div>
  );
}
