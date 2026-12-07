import { useNavigate, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { FormatSheet } from '@/features/match/format-sheet';
import { MatchNotFoundScreen } from '@/features/match/match-not-found-screen';
import { useLayoutMode } from '@/hooks/use-layout-mode';
import { useWakeLock } from '@/hooks/use-wake-lock';
import type { LayoutMode } from '@/lib/layout-mode';
import {
  CompactLandscapeLayout,
  CompactPortraitLayout,
} from './compact-layouts';
import { ContextActions } from './context-actions';
import { halfOrder, serveSignature } from './control-derive';
import { GameEndBar } from './game-end-bar';
import { MatchOverDialog } from './game-over-dialogs';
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

type SheetKind = 'events' | 'correct' | 'format' | null;

const LAYOUTS: Record<
  LayoutMode,
  (props: { view: ScoringView }) => React.ReactNode
> = {
  'compact-portrait': CompactPortraitLayout,
  'compact-landscape': CompactLandscapeLayout,
  regular: RegularLayout,
  desktop: DesktopLayout,
};

/** /m/$id/control: the Floor scoring screen. The court is the input surface;
 *  the viewport picks one of four layouts around it. */
export function ControlScreen({ matchId }: { matchId: string }) {
  const control = useControlMatch(matchId);
  const { row, match } = control;
  const prefs = useControlPrefs(matchId);
  const act = useControlActions(control, prefs);
  const { mode, courtOrientation } = useLayoutMode();
  const parts = useScoringParts(control, prefs, act, mode);
  const navigate = useNavigate();
  const router = useRouter();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [isFinishing, setFinishing] = useState(false);
  const { state, config, events, loaded } = match;
  const { names, access, scorer, meta } = row;
  useWakeLock();
  useServeHaptic(serveSignature(state, config), loaded);

  const showToss =
    !prefs.tossSeen &&
    loaded &&
    row.status === 'ready' &&
    parts.canAct &&
    events.length === 1 &&
    events[0]?.type === 'match.start';
  const close = (open: boolean) => !open && setSheet(null);
  const back = () => navigate({ to: '/m/$id', params: { id: matchId } });
  const correct = () => setSheet('correct');
  const [first, second] = halfOrder(
    courtOrientation,
    parts.isSquash,
    parts.nearSide
  );
  useScoringKeys(parts.canAct && !sheet && !showToss && !isFinishing, {
    f: () => act.tap(first),
    j: () => act.tap(second),
    z: act.undo,
    e: () => parts.canChangeEnds && act.flipEnds(),
    c: correct,
  });

  if (row.deleted || row.status === 'missing') {
    return <MatchNotFoundScreen reason={row.deleted ? 'deleted' : 'bad'} />;
  }

  const view: ScoringView = {
    matchId,
    orientation: courtOrientation,
    parts,
    on: { undo: act.undo, correct, changeEnds: act.flipEnds },
    slots: {
      menu: (
        <MoreMenu
          sport={parts.sport}
          colorId={prefs.courtColors[parts.sport]}
          canScore={access.canScore}
          onPickColor={(id) =>
            prefs.setCourtColors((c) => ({ ...c, [parts.sport]: id }))
          }
          onChangeEnds={parts.canChangeEnds ? act.flipEnds : undefined}
          onCorrect={correct}
          onEvents={() => setSheet('events')}
          onFormat={access.canEditMatch ? () => setSheet('format') : undefined}
          onBack={back}
        />
      ),
      overlay:
        loaded && !access.canScore ? (
          <ViewOnlyOverlay matchId={matchId} />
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
          model={parts.context}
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
          onNext={
            state.matchOver ? () => setFinishing(true) : act.startNextGame
          }
          onChangeEnds={
            !state.matchOver && !parts.isSquash ? act.flipEnds : undefined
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
      {parts.canAct && state.matchOver && isFinishing && (
        <MatchOverDialog
          endReason={state.endReason}
          winnerName={
            state.winner
              ? state.winner === 'A'
                ? parts.heading.a
                : parts.heading.b
              : ''
          }
          gamesWon={state.gamesWon}
          onRematch={() => router.navigate({ href: `/new?rematch=${matchId}` })}
          onBack={back}
          onUndo={() => {
            setFinishing(false);
            act.undo();
          }}
        />
      )}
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
