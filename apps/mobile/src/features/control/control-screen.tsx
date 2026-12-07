import { serveSignature } from '@sb/engine';
import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { haptics } from '@/lib/haptics';
import { useLayoutMode } from '@/lib/layout-mode';
import { scorerGate } from '@/lib/scorer-gate';
import { ContextActions } from './context-actions';
import { GameEndBar } from './game-end-bar';
import { MoreSheet } from './more-sheet';
import { PauseBanner } from './pause-banner';
import { ScoreCorrectSheet } from './score-correct-sheet';
import { TakeOverOverlay, ViewOnlyOverlay } from './scorer-lock-overlay';
import type { ScoringView } from './scoring-chrome';
import { LandscapeLayout, PortraitLayout } from './scoring-layouts';
import { StatusBadges } from './strip-pills';
import { TossDialog } from './toss-dialog';
import { useControlActions } from './use-control-actions';
import { useControlMatch } from './use-control-match';
import { useControlPrefs } from './use-control-prefs';
import { useScoringParts } from './use-scoring-parts';

type SheetKind = 'more' | 'correct' | 'match' | null;

/** The scorer's court on /m/[id]. The court is the input surface; the
 *  phone's orientation picks the layout around it. */
export function ControlScreen({
  matchId,
  presentedToken,
  onFinish,
  onWatch,
  renderMatchSheet,
}: {
  matchId: string;
  presentedToken: string | null;
  /** Finish on the match-over guard: show the result. */
  onFinish: () => void;
  /** This device can't score: show the read-only viewer instead. */
  onWatch: () => void;
  /** The match sheet (share, QR, settings), opened from the Match button. */
  renderMatchSheet?: (isOpen: boolean, onClose: () => void) => React.ReactNode;
}) {
  const control = useControlMatch(matchId, presentedToken);
  const { row, match } = control;
  const prefs = useControlPrefs(matchId);
  const act = useControlActions(control, prefs);
  const parts = useScoringParts(control, prefs, act);
  const { mode } = useLayoutMode();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const { state, config, events, loaded } = match;
  const { names, access, scorer, meta } = row;
  useKeepAwake();
  useServeHaptic(serveSignature(state, config), loaded);

  const gate = scorerGate({
    status: row.status,
    canScore: access.canScore,
    activeDeviceId: scorer.deviceId,
    isActive: scorer.isActive,
  });
  const showToss =
    !prefs.tossSeen &&
    loaded &&
    row.status === 'ready' &&
    parts.canAct &&
    events.length === 1 &&
    events[0]?.type === 'match.start';
  const close = () => setSheet(null);
  const correct = () => setSheet('correct');

  const view: ScoringView = {
    parts,
    on: {
      undo: act.undo,
      correct,
      more: () => setSheet('more'),
      openMatch: () => setSheet('match'),
    },
    slots: {
      overlay:
        loaded && gate.mode === 'view-only' ? (
          <ViewOnlyOverlay onWatch={onWatch} />
        ) : gate.mode === 'take-over' ? (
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
          isCompact={mode === 'compact-landscape'}
          onUndo={act.undo}
          onNext={state.matchOver ? onFinish : act.startNextGame}
          onChangeEnds={
            !state.matchOver && !parts.isSquash ? act.flipEnds : undefined
          }
        />
      ),
    },
  };

  return (
    <View className="flex-1 bg-background">
      {mode === 'compact-landscape' ? (
        <LandscapeLayout view={view} />
      ) : (
        <PortraitLayout view={view} />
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
      <MoreSheet
        isOpen={sheet === 'more'}
        onClose={close}
        sport={parts.sport}
        colorId={prefs.courtColors[parts.sport]}
        canScore={access.canScore}
        onPickColor={(id) => prefs.setCourtColor(parts.sport, id)}
        onChangeEnds={parts.canChangeEnds ? act.flipEnds : undefined}
        onCorrect={correct}
        onHome={() => router.replace('/')}
      />
      <ScoreCorrectSheet
        isOpen={sheet === 'correct'}
        onClose={close}
        games={state.games}
        gamesWon={state.gamesWon}
        gamesToWin={config.gamesToWin}
        unit={parts.unit}
        names={names.teamNames}
        onApply={(games, gamesWon) => {
          act.correctScore(games, gamesWon);
          close();
        }}
      />
      {renderMatchSheet?.(sheet === 'match', close)}
    </View>
  );
}

/** A selection tick when the serve changes hands or courts, so the operator
 *  feels it without looking. Silent until the match has loaded. */
function useServeHaptic(signature: string, isLoaded: boolean) {
  const previous = useRef(signature);
  useEffect(() => {
    if (previous.current === signature) return;
    previous.current = signature;
    if (isLoaded) haptics.select();
  }, [signature, isLoaded]);
}
