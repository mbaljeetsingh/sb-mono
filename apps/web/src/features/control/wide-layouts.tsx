import {
  ListChecks,
  PanelRightClose,
  PanelRightOpen,
  PencilLine,
} from 'lucide-react';
import { AppLogo } from '@/components/app-logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { MatchConsole } from '@/features/match/match-console';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { cn } from '@/lib/utils';
import { Keycap } from './keycap';
import { CallCard, RallySheetCard } from './rally-sheet-card';
import {
  HomeButton,
  MatchButton,
  PointPill,
  type ScoringView,
  ShareButton,
  StripTitle,
  TeamsHeading,
} from './scoring-chrome';
import { ScoringCourt } from './scoring-court';
import { GamesPill, LivePill } from './strip-pills';
import { UndoButton } from './undo-button';
import { useScoringKeys } from './use-scoring-keys';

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
          <ThemeToggle className="size-11" />
          <ShareButton matchId={matchId} heading={parts.heading} />
          <MatchButton
            onClick={on.openMatch}
            className="h-11"
            hasShare={false}
          />
          <HomeButton matchId={view.matchId} />
        </span>
      </header>
      <ScoringCourt
        court={parts.court}
        orientation={view.orientation}
        rails={parts.rails}
        overlay={slots.overlay}
      />
      {slots.context}
      {/* A third of a tablet can be too narrow for the call and for the bar
          after a game, so their column has a least width, and the sheet gives
          way. Higher than usual, the row grows and the court gives way:
          nothing here may end up below the edge. */}
      <div className="flex min-h-53 shrink-0 gap-4">
        <RallySheetCard
          {...parts.sheet}
          className="min-w-0 flex-[2] max-[700px]:hidden"
        />
        <div className="flex min-w-96 flex-1 flex-col gap-3">
          {slots.guard ?? (
            <>
              {/* Takes what Undo leaves and never asks for more, so the
                  court doesn't jump at a long call. The least height above
                  holds two lines of one, with the sentence under it. */}
              <CallCard
                {...parts.call}
                className="min-h-0 grow basis-0 overflow-hidden"
              />
              {parts.canScore && (
                <UndoButton
                  summary={parts.undo}
                  onUndo={on.undo}
                  onCorrect={on.correct}
                  className="h-16"
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function DesktopLayout({ view }: { view: ScoringView }) {
  const { parts, slots, matchId } = view;
  const isFromBehind = view.orientation === 'portrait';
  // The panel is for before and after play; hidden, the court takes the
  // width. Kept per device.
  const [isPanelOpen, setPanelOpen] = useLocalStorage(
    'sb:console-panel',
    true,
    (v): v is boolean => typeof v === 'boolean'
  );
  const togglePanel = () => setPanelOpen((open) => !open);
  useScoringKeys(true, { p: togglePanel });
  const PanelIcon = isPanelOpen ? PanelRightClose : PanelRightOpen;
  const panelLabel = isPanelOpen ? 'Hide panel (P)' : 'Show panel (P)';
  const strip = (
    <div className="flex shrink-0 flex-wrap items-center gap-4">
      <GamesPill games={parts.completed} unit={parts.unit} />
      <StripTitle
        title={parts.title}
        badges={slots.badges}
        className="items-start text-xl"
      />
      <PointPill pill={parts.pointPill} />
      <span className="ml-auto flex min-w-0 items-baseline gap-3">
        <span className="text-muted-foreground">Umpire's call</span>
        <span className="truncate text-2xl font-extrabold">
          {parts.call.text}
        </span>
      </span>
    </div>
  );
  const rest = (
    <>
      {slots.context}
      {slots.guard ?? <DesktopControls view={view} />}
      <RallySheetCard {...parts.sheet} className="shrink-0" />
    </>
  );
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
          <ShareButton matchId={matchId} heading={parts.heading} />
          <ThemeToggle className="size-11" />
          <Button
            variant="ghost"
            size="icon"
            aria-label={panelLabel}
            aria-pressed={isPanelOpen}
            title={panelLabel}
            className="size-11 rounded-full text-fg-muted"
            onClick={togglePanel}
          >
            <PanelIcon />
          </Button>
        </span>
      </header>
      {slots.banner}
      <div className="flex min-h-0 flex-1 gap-8 px-8 py-5">
        {/* Seen from behind, the court runs top to bottom, so it takes the
            column's full height with everything else beside it. */}
        <main
          className={cn(
            'flex min-w-0 flex-1 gap-4',
            isFromBehind ? 'gap-6' : 'flex-col'
          )}
        >
          {!isFromBehind && strip}
          <ScoringCourt
            court={parts.court}
            orientation={view.orientation}
            rails={parts.rails}
            hasKeycaps
            overlay={slots.overlay}
            className={cn(isFromBehind && 'w-[42%] max-w-md flex-none')}
          />
          {isFromBehind ? (
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              {strip}
              {rest}
            </div>
          ) : (
            rest
          )}
        </main>
        {isPanelOpen && (
          <MatchConsole
            matchId={matchId}
            courtColor={view.courtColor}
            onChangeEnds={view.on.anytimeEnds}
            onWatch={view.on.watch}
          />
        )}
      </div>
    </div>
  );
}

function DesktopControls({ view }: { view: ScoringView }) {
  const { parts, on } = view;
  return (
    <div className="flex shrink-0 items-center justify-center gap-3">
      {parts.canScore && (
        <UndoButton
          summary={parts.undo}
          onUndo={on.undo}
          onCorrect={on.correct}
          keycap="Z"
          className="w-[26rem] min-w-0 shrink"
        />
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
      {on.events && (
        <Button
          variant="secondary"
          className="h-14 gap-2.5 rounded-2xl px-5 text-[15px]"
          onClick={on.events}
        >
          <ListChecks className="size-5" />
          Timeouts and cards
        </Button>
      )}
    </div>
  );
}
