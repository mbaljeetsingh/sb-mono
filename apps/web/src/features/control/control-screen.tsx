import { halfOrder, isPreMatchLog, serveSignature } from '@sb/engine';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { FormatSheet } from '@/features/match/format-sheet';
import { MatchNotFoundScreen } from '@/features/match/match-not-found-screen';
import { MatchSheet } from '@/features/match/match-sheet';
import { useLayoutMode } from '@/hooks/use-layout-mode';
import { useWakeLock } from '@/hooks/use-wake-lock';
import type { LayoutMode } from '@/lib/layout-mode';
import {
  CompactLandscapeLayout,
  CompactPortraitLayout,
} from './compact-layouts';
import { ContextActions } from './context-actions';
import { GameEndBar } from './game-end-bar';
import { MatchEventsSheet } from './match-events-sheet';
import { MoreMenu } from './more-menu';
import { PauseBanner } from './pause-banner';
import type { ScoringView } from './scoring-chrome';
import { ScoreCorrectSheet } from './score-correct-sheet';
import { TakeOverOverlay, ViewOnlyOverlay } from './scorer-lock-overlay';
import { StatusBadges } from './strip-pills';
import { TossDialog } from './toss-dialog';
import { useControlActions } from './use-control-actions';
import { useControlMatch } from './use-control-match';
import { useControlPrefs } from './use-control-prefs';
import { useScoringKeys } from './use-scoring-keys';
import { useScoringParts } from './use-scoring-parts';
import { useServeHaptic } from './use-serve-haptic';
import { DesktopLayout, RegularLayout } from './wide-layouts';

type SheetKind = 'events' | 'correct' | 'format' | 'match' | null;

const LAYOUTS: Record<
  LayoutMode,
  (props: { view: ScoringView }) => React.ReactNode
> = {
  'compact-portrait': CompactPortraitLayout,
  'compact-landscape': CompactLandscapeLayout,
  regular: RegularLayout,
  desktop: DesktopLayout,
};

/** The Floor scoring screen on /m/$id. The court is the input surface; the
 *  viewport picks one of four layouts around it. */
export function ControlScreen({
  matchId,
  onFinish,
  onWatch,
}: {
  matchId: string;
  /** Finish on the match-over guard: show the result. */
  onFinish: () => void;
  /** This device can't score: show the read-only viewer instead. */
  onWatch: () => void;
}) {
  const control = useControlMatch(matchId);
  const { row, match } = control;
  const prefs = useControlPrefs(matchId);
  const act = useControlActions(control, prefs);
  const { mode, courtOrientation, turnCourt } = useLayoutMode();
  const parts = useScoringParts(control, prefs, act, mode);
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const { state, config, events, loaded } = match;
  const { names, access, scorer, meta } = row;
  useWakeLock();
  useServeHaptic(serveSignature(state, config), loaded);

  const showToss =
    !prefs.tossSeen &&
    loaded &&
    row.status === 'ready' &&
    parts.canAct &&
    isPreMatchLog(events);
  const close = (open: boolean) => !open && setSheet(null);
  const home = () => navigate({ to: '/' });
  const correct = () => setSheet('correct');
  const [first, second] = halfOrder(
    courtOrientation,
    parts.isSquash,
    parts.nearSide
  );
  // On desktop the match sheet is the side panel, not a modal: a 'match'
  // left open from a narrower window must not switch the keys off.
  const isModalOpen =
    sheet !== null && !(sheet === 'match' && mode === 'desktop');
  useScoringKeys(parts.canAct && !isModalOpen && !showToss, {
    f: () => act.tap(first),
    j: () => act.tap(second),
    z: act.undo,
    // swapEnds: pre-match the ends swap also hands over the first serve,
    // as the Change ends button beside the court does.
    e: () => parts.canChangeEnds && act.swapEnds(),
    c: correct,
  });

  if (row.deleted || row.status === 'missing') {
    return <MatchNotFoundScreen reason={row.deleted ? 'deleted' : 'bad'} />;
  }

  const view: ScoringView = {
    matchId,
    orientation: courtOrientation,
    parts,
    on: {
      undo: act.undo,
      correct,
      changeEnds: act.swapEnds,
      openMatch: () => setSheet('match'),
      turnCourt,
      events: parts.canScore ? () => setSheet('events') : undefined,
    },
    slots: {
      menu: (
        <MoreMenu
          sport={parts.sport}
          colorId={prefs.courtColors[parts.sport]}
          canScore={access.canScore}
          onPickColor={(id) =>
            prefs.setCourtColors((c) => ({ ...c, [parts.sport]: id }))
          }
          onChangeEnds={parts.canChangeEnds ? act.swapEnds : undefined}
          onCorrect={correct}
          onEvents={() => setSheet('events')}
          onFormat={access.canEditMatch ? () => setSheet('format') : undefined}
          onHome={home}
        />
      ),
      overlay:
        loaded && !access.canScore ? (
          <ViewOnlyOverlay onWatch={onWatch} />
        ) : !scorer.isActive ? (
          <TakeOverOverlay onClaim={act.claimScoring} />
        ) : null,
      banner: (
        <PauseBanner
          timeout={state.timeout}
          isSuspended={state.suspended}
          name={(side) => (side === 'A' ? parts.heading.a : parts.heading.b)}
          onEndTimeout={act.endTimeout}
        />
      ),
      badges: (
        <StatusBadges
          state={state}
          events={events}
          setChoiceAt={config.setChoiceAt ?? 8}
        />
      ),
      context: parts.context && (
        <ContextActions
          // Desktop's controls row has Change ends (E), so it shows once.
          model={
            mode === 'desktop'
              ? { ...parts.context, showEnds: false }
              : parts.context
          }
          on={{
            onSwapEnds: act.swapEnds,
            onSwapServer: act.swapServer,
            onServeBox: act.chooseServeBox,
            onSetChoice: act.chooseGameTarget,
            onSwapPartners: act.swapPartners,
          }}
        />
      ),
      guard: parts.boundary && (
        <GameEndBar
          boundary={parts.boundary}
          events={events}
          breakSeconds={parts.breakSeconds}
          onUndo={act.undo}
          onNext={state.matchOver ? onFinish : act.startNextGame}
          onChangeEnds={
            !state.matchOver && !parts.isSquash ? act.swapEnds : undefined
          }
        />
      ),
    },
  };
  const Layout = LAYOUTS[mode];

  return (
    <div
      data-layout={mode}
      className="fixed inset-0 overflow-hidden bg-background font-sans text-foreground"
    >
      <Layout view={view} />
      {showToss && (
        <TossDialog
          // Picking the starting partners edits the row; co-scorers can't.
          isDoubles={meta.isDoubles && access.canEditMatch}
          teamNames={names.teamNames}
          players={names.players}
          onCommit={act.commitToss}
          onSkip={() => prefs.setTossSeen(true)}
        />
      )}
      <MatchEventsSheet
        open={sheet === 'events'}
        onOpenChange={close}
        names={names.teamNames}
        isSingleGame={config.gamesToWin <= 1}
        on={{ ...act, openCorrection: correct }}
      />
      <ScoreCorrectSheet
        open={sheet === 'correct'}
        onOpenChange={close}
        games={state.games}
        gamesWon={state.gamesWon}
        gamesToWin={config.gamesToWin}
        unit={parts.unit}
        names={names.teamNames}
        onApply={(games, gamesWon) => {
          act.correctScore(games, gamesWon);
          setSheet(null);
        }}
      />
      {mode !== 'desktop' && (
        <MatchSheet
          matchId={matchId}
          open={sheet === 'match'}
          onOpenChange={close}
          onEvents={view.on.events}
        />
      )}
      <FormatSheet
        matchId={matchId}
        open={sheet === 'format'}
        onOpenChange={close}
        scoringLockedTo={
          events.some((e) => e.type === 'point') ? config.scoring : undefined
        }
      />
    </div>
  );
}
