import { halfOrder } from '@sb/engine';
import {
  HomeButton,
  MatchButton,
  PointPill,
  type ScoringView,
  StripTitle,
} from './scoring-chrome';
import { ScoringCourt } from './scoring-court';
import { FinishedGames, GamesPill, LivePill } from './strip-pills';
import { RailTallies } from './team-rail';
import { UndoButton } from './undo-button';

// Phones. Portrait: the court runs top to bottom, the game strip above it and
// Undo / Match as the bottom bar. Landscape (under 500 px tall): height is
// what the court lacks, so it gets all of it but one slim bar, with no team
// rails beside it and its net posts on the sidelines. The bar holds the game
// (or the game-point flag), the rails' read-outs (games won, games in the
// set, cards), Undo, the court tools, Match, Live and Home; choices that name
// players, such as who starts in doubles, get a row over it while they're
// open, and the game-end guard takes the place of the status and actions.

export function CompactPortraitLayout({ view }: { view: ScoringView }) {
  const { parts, slots, on } = view;
  return (
    <div className="flex h-full flex-col pt-safe px-safe">
      {slots.banner}
      <header className="flex h-14 shrink-0 items-center gap-2 pr-3 pl-4">
        <StripTitle
          title={parts.title}
          className="flex-1 items-start"
          badges={
            // One line. What doesn't fit on it wraps out of sight, so a
            // score is never cut or covered. The empty box before it lets
            // even the first thing wrap.
            <span className="flex h-5.5 max-w-full flex-wrap items-center gap-x-2 overflow-hidden before:-mr-2 before:h-full before:content-[''] empty:hidden">
              {slots.badges}
              <FinishedGames
                games={parts.completed}
                unit={parts.unit}
                latestOnly
                className="h-5.5 gap-1.5 text-xs"
              />
            </span>
          }
        />
        <span className="flex shrink-0 items-center">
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
  // The choices open only for a moment (who starts in doubles, squash's
  // box and set call, ending a game at 7–0) are spelt out: they get a row of
  // their own over the bar rather than wrapping in its middle.
  const choices = parts.context;
  const order = halfOrder('landscape', parts.isSquash, parts.nearSide);
  const hasChoices =
    !!choices &&
    (choices.partnerSwaps.length > 0 ||
      choices.setChoice !== null ||
      choices.canEndAtSevenNil ||
      choices.serveBox !== null);
  return (
    <div className="relative flex h-full flex-col px-safe-or-4 pt-1.5 pb-safe-or-2">
      {slots.banner}
      <ScoringCourt
        court={parts.court}
        orientation="landscape"
        rails={parts.rails}
        hasRails={false}
        isNetOnSidelines
        overlay={slots.overlay}
      />
      {hasChoices && !slots.guard && (
        <div className="shrink-0 pt-1.5">{slots.context}</div>
      )}
      <footer className="flex shrink-0 items-center gap-2 pt-1.5">
        {slots.guard ? (
          // In the flow, not over the court: the guard is there so the
          // scorer can check the score, so the numerals stay readable. It
          // names the game and its winner, so the status gives it the room.
          <div className="min-w-0 flex-1">{slots.guard}</div>
        ) : (
          <>
            <span className="flex shrink-0 items-center gap-2">
              {parts.pointPill ? (
                // The pill's colour names the team, so the words don't
                // have to: "Game point" alone.
                <span className="flex" title={parts.pointPill.text}>
                  <span className="flex" aria-hidden="true">
                    <PointPill
                      pill={{
                        side: parts.pointPill.side,
                        text: parts.rails[parts.pointPill.side].point ?? '',
                      }}
                    />
                  </span>
                  <span className="sr-only">{parts.pointPill.text}</span>
                </span>
              ) : (
                <StripTitle title={parts.title} badges={null} />
              )}
              {slots.badges}
              <RailTallies rails={parts.rails} order={order} />
              {/* The last game's score, where the bar has the room. */}
              <GamesPill
                games={parts.completed}
                unit={parts.unit}
                latestOnly
                className="max-[760px]:hidden"
              />
            </span>
            {parts.canScore && (
              <UndoButton
                summary={parts.undo}
                onUndo={on.undo}
                onCorrect={on.correct}
                className="h-11 w-[34%] max-w-80 shrink rounded-xl"
              />
            )}
            {/* Room for two icon-only tools (the row is a size container,
                so it has no width of its own): Undo gives way first. */}
            <div className="flex min-w-26 flex-1 justify-center *:flex-nowrap">
              {!hasChoices && slots.context}
            </div>
            <MatchButton
              onClick={on.openMatch}
              className="h-11 shrink-0 rounded-xl max-[760px]:px-3.5"
              labelClassName="max-[760px]:sr-only"
            />
          </>
        )}
        <span className="flex shrink-0 items-center">
          <LivePill {...parts.live} />
          <HomeButton matchId={view.matchId} />
        </span>
      </footer>
    </div>
  );
}
