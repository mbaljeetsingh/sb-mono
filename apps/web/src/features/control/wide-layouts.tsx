import { Link } from '@tanstack/react-router';
import { ArrowLeftRight, ExternalLink, PencilLine } from 'lucide-react';
import { AppLogo } from '@/components/app-logo';
import { Button } from '@/components/ui/button';
import { Keycap } from './keycap';
import { CallCard, RallySheetCard } from './rally-sheet-card';
import {
  MatchButton,
  PointPill,
  type ScoringView,
  StripTitle,
  TeamsHeading,
} from './scoring-chrome';
import { ScoringCourt } from './scoring-court';
import { GamesPill, LivePill } from './strip-pills';
import { UndoButton } from './undo-button';

// Tablets and desktops. Regular: the court fills the width, with the rally
// sheet, the umpire's call and a large Undo under it. Desktop: a streaming
// console, the court and sheet on the left and keyboard scoring.

export function RegularLayout({ view }: { view: ScoringView }) {
  const { parts, slots, on, matchId } = view;
  return (
    <div className="flex h-full flex-col gap-3 px-safe-or-6 pt-safe-or-4 pb-safe-or-4">
      {slots.banner}
      <header className="flex shrink-0 items-center justify-between gap-4">
        <span className="flex min-w-0 items-baseline gap-4">
          <TeamsHeading
            a={parts.heading.a}
            b={parts.heading.b}
            className="text-3xl"
          />
          <span className="hidden truncate text-muted-foreground lg:block">
            {parts.heading.description}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {slots.badges}
          <PointPill pill={parts.pointPill} />
          <GamesPill games={parts.completed} unit={parts.unit} />
          <LivePill {...parts.live} />
          <MatchButton matchId={matchId} className="h-11" />
          {slots.menu}
        </span>
      </header>
      <ScoringCourt
        court={parts.court}
        orientation={view.orientation}
        rails={parts.rails}
        overlay={slots.overlay}
      />
      {slots.context}
      <div className="flex h-52 shrink-0 gap-4">
        <RallySheetCard {...parts.sheet} className="min-w-0 flex-[2]" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {slots.guard ?? (
            <>
              <CallCard {...parts.call} className="flex-1" />
              <UndoButton
                summary={parts.undo}
                onUndo={on.undo}
                onCorrect={on.correct}
                className="h-16"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function DesktopLayout({ view }: { view: ScoringView }) {
  const { parts, slots, matchId } = view;
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center gap-5 border-b border-border px-8">
        <AppLogo size="sm" />
        <span className="h-6 w-px bg-border" />
        <TeamsHeading
          a={parts.heading.a}
          b={parts.heading.b}
          className="text-xl"
        />
        <span className="truncate text-muted-foreground">
          {parts.heading.description}
        </span>
        <span className="ml-auto flex items-center gap-2">
          <LivePill {...parts.live} showSynced />
          <MatchButton matchId={matchId} className="h-11" />
          {slots.menu}
        </span>
      </header>
      {slots.banner}
      <div className="flex min-h-0 flex-1 gap-8 px-8 py-5">
        <main className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex shrink-0 items-center gap-4">
            <GamesPill games={parts.completed} unit={parts.unit} />
            <StripTitle
              title={parts.title}
              badges={slots.badges}
              className="items-start text-xl"
            />
            <PointPill pill={parts.pointPill} />
            <span className="ml-auto flex min-w-0 items-baseline gap-3">
              <span className="text-muted-foreground">Call</span>
              <span className="truncate text-2xl font-extrabold">
                {parts.call.text}
              </span>
            </span>
          </div>
          <ScoringCourt
            court={parts.court}
            orientation="landscape"
            rails={parts.rails}
            hasKeycaps
            overlay={slots.overlay}
          />
          {slots.context}
          {slots.guard ?? <DesktopControls view={view} />}
          <RallySheetCard {...parts.sheet} className="shrink-0" />
        </main>
        <ConsolePlaceholder matchId={matchId} />
      </div>
    </div>
  );
}

function DesktopControls({ view }: { view: ScoringView }) {
  const { parts, on } = view;
  return (
    <div className="flex shrink-0 items-center gap-3">
      <UndoButton
        summary={parts.undo}
        onUndo={on.undo}
        onCorrect={on.correct}
        keycap="Z"
        className="w-[36%] max-w-[26rem]"
      />
      {parts.canChangeEnds && (
        <Button
          variant="secondary"
          className="h-14 gap-2.5 rounded-2xl px-5 text-[15px]"
          onClick={on.changeEnds}
        >
          <ArrowLeftRight className="size-5" />
          Change ends
          <Keycap>E</Keycap>
        </Button>
      )}
      {parts.canScore && (
        <Button
          variant="secondary"
          className="h-14 gap-2.5 rounded-2xl px-5 text-[15px]"
          onClick={on.correct}
        >
          <PencilLine className="size-5" />
          Correct score
          <Keycap>C</Keycap>
        </Button>
      )}
      <p className="ml-auto max-w-64 text-right text-sm text-muted-foreground">
        F and J score the side they sit on. They swap when ends change.
      </p>
    </div>
  );
}

/** The stream console (overlay preview, OBS URL, look, TV) is built
 *  separately; until then the match page has all of it. */
function ConsolePlaceholder({ matchId }: { matchId: string }) {
  return (
    <aside className="flex w-80 shrink-0 flex-col gap-3 self-start rounded-2xl border border-dashed border-border p-5 xl:w-96">
      <h2 className="font-semibold">Stream and share</h2>
      <p className="text-sm text-muted-foreground">
        The overlay, OBS link, look and TV scoreboard are on the match page.
      </p>
      <Button
        variant="outline"
        className="self-start"
        render={<Link to="/m/$id" params={{ id: matchId }} />}
      >
        <ExternalLink />
        Open match page
      </Button>
    </aside>
  );
}
