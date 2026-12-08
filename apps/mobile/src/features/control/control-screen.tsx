import { serveSignature } from '@sb/engine';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { MatchSheet } from '@/features/match/match-sheet';
import { haptics } from '@/lib/haptics';
import { useLayoutMode } from '@/lib/layout-mode';
import { ContextActions } from './context-actions';
import { GameEndBar } from './game-end-bar';
import { MatchEventsSheet } from './match-events-sheet';
import { PauseBanner } from './pause-banner';
import { ScoreCorrectSheet } from './score-correct-sheet';
import { TakeOverOverlay, ViewOnlyOverlay } from './scorer-lock-overlay';
import type { ScoringView } from './scoring-chrome';
import { LandscapeLayout, PortraitLayout } from './scoring-layouts';
import { StatusBadges } from './strip-pills';
import { useControlActions } from './use-control-actions';
import { useControlMatch } from './use-control-match';
import { useControlPrefs } from './use-control-prefs';
import { useScoringParts } from './use-scoring-parts';

type SheetKind = 'correct' | 'events' | 'match' | null;

/** The scorer's court on /m/[id]. The court is the input surface; the
 *  phone's orientation picks the layout around it. */
export function ControlScreen({
  matchId,
  presentedToken,
  onFinish,
  onWatch,
}: {
  matchId: string;
  presentedToken: string | null;
  /** Finish on the match-over guard: show the result. */
  onFinish: () => void;
  /** This device can't score: show the read-only viewer instead. */
  onWatch: () => void;
}) {
  const control = useControlMatch(matchId, presentedToken);
  const { row, match } = control;
  const prefs = useControlPrefs(matchId);
  const act = useControlActions(control, prefs);
  const parts = useScoringParts(control, prefs, act);
  const { mode } = useLayoutMode();
  const [sheet, setSheet] = useState<SheetKind>(null);
  // A sheet to open once the current one has gone: iOS shows one at a time.
  const [queued, setQueued] = useState<SheetKind>(null);
  const openNext = (kind: SheetKind) => {
    setQueued(kind);
    setSheet(null);
  };
  const reveal = () => {
    setSheet(queued);
    setQueued(null);
  };
  const { state, config, events, loaded } = match;
  const { names, access, scorer } = row;
  useKeepAwake();
  useServeHaptic(serveSignature(state, config), loaded);

  const close = () => setSheet(null);
  const correct = () => setSheet('correct');

  const view: ScoringView = {
    parts,
    on: {
      undo: act.undo,
      correct,
      openMatch: () => setSheet('match'),
    },
    slots: {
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
            !state.matchOver && !parts.isSquash ? act.swapEnds : undefined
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
      <MatchEventsSheet
        isOpen={sheet === 'events'}
        onClose={close}
        onClosed={reveal}
        names={names.teamNames}
        isSingleGame={config.gamesToWin <= 1}
        on={{ ...act, openCorrection: () => openNext('correct') }}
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
      <MatchSheet
        matchId={matchId}
        isOpen={sheet === 'match'}
        onClose={close}
        onClosed={reveal}
        onCorrect={access.canScore ? () => openNext('correct') : undefined}
        onEvents={access.canScore ? () => openNext('events') : undefined}
        onChangeEnds={
          access.canScore && parts.canChangeEnds
            ? () => {
                close();
                act.swapEnds();
              }
            : undefined
        }
        onWatch={() => {
          close();
          onWatch();
        }}
        courtColor={{
          sport: parts.sport,
          value: prefs.courtColors[parts.sport],
          onPick: (id) => prefs.setCourtColor(parts.sport, id),
        }}
      />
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
