import { type SideId, unitNoun } from '@sb/engine';
import { presetLabel, seriesLabel } from '@sb/sync';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from '@/components/ui/toast';
import { FormatSheet } from '@/features/match/format-sheet';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { courtSurfaceClass } from '@/lib/court-colors';
import { sportIdFromPreset } from '@/lib/sports';
import { ControlFooter } from './control-footer';
import { ControlHeader } from './control-header';
import { ControlStrip } from './control-strip';
import { otherSide, serveSignature, swapWindows } from './control-derive';
import { halfView } from './court-cells';
import { CourtFrame, orientationOf } from './court-frame';
import { GameOverDialog, MatchOverDialog } from './game-over-dialogs';
import { MatchEventsSheet } from './match-events-sheet';
import { PauseBanner } from './pause-banner';
import { partnerSwaps } from './partner-swaps';
import { ScoreCorrectSheet } from './score-correct-sheet';
import { TakeOverOverlay, ViewOnlyOverlay } from './scorer-lock-overlay';
import { TossDialog } from './toss-dialog';
import { useControlActions } from './use-control-actions';
import { useControlMatch } from './use-control-match';
import { useControlPrefs } from './use-control-prefs';
import { useServeHaptic } from './use-serve-haptic';

type SheetKind = 'events' | 'correct' | 'format' | null;

/** /m/$id/control: the scorer's phone courtside. */
export function ControlScreen({ matchId }: { matchId: string }) {
  const control = useControlMatch(matchId);
  const { row, match } = control;
  const prefs = useControlPrefs(matchId);
  const act = useControlActions(control, prefs);
  const navigate = useNavigate();
  const router = useRouter();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const { state, config, events, loaded } = match;
  const { names, access, scorer, meta, format } = row;
  useWakeLock();
  useServeHaptic(serveSignature(state, config), loaded);

  const sport = sportIdFromPreset(format.preset);
  const isSquash = sport === 'squash';
  const layout = isSquash ? 'stacked' : prefs.layout;
  const surfaceClass = courtSurfaceClass(sport, prefs.courtColors[sport]);
  const unit = unitNoun(config);
  const windows = swapWindows(events, state);
  const order: [SideId, SideId] = prefs.sidesSwapped ? ['B', 'A'] : ['A', 'B'];
  const views = {
    A: halfView('A', state, config, events, names, meta.isDoubles),
    B: halfView('B', state, config, events, names, meta.isDoubles),
  };
  const name = (side: SideId) =>
    names.teamNames[side === 'A' ? 'a' : 'b'] || `Team ${side}`;
  const canAct = access.canScore && scorer.isActive;
  const isSetup = windows.isPreMatch && !state.matchOver;
  const isTableTennisChoice =
    config.serveRule === 'alternate' && state.doubles && !windows.isPreMatch;
  const lastGame = state.games.at(-1) ?? { a: 0, b: 0 };
  const showToss = !prefs.tossSeen && loaded && canAct && windows.isPreMatch;
  const close = (open: boolean) => !open && setSheet(null);
  const back = () => navigate({ to: '/m/$id', params: { id: matchId } });

  const claim = () =>
    row
      .claimScoring(access.writeToken)
      .then(
        (ok) => !ok && toast.error("Couldn't take over scoring. Try again.")
      )
      .catch(() => toast.error("Couldn't take over scoring. Try again."));

  return (
    <div className="fixed inset-0 bg-muted/40 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] font-sans sm:bg-muted">
      <div
        className={`mx-auto flex h-full flex-col bg-background text-foreground sm:border-x sm:border-border sm:shadow-2xl ${layout === 'sideBySide' ? 'max-w-5xl' : 'max-w-2xl'}`}
      >
        <ControlHeader
          matchId={matchId}
          label={
            state.matchOver ? 'Match complete' : `${name('A')} vs ${name('B')}`
          }
          pendingCount={match.pendingCount}
          isScoringHere={scorer.isClaimedByMe}
          onMore={() => setSheet('events')}
        />
        <PauseBanner
          timeout={state.timeout}
          isSuspended={state.suspended}
          name={name}
          onEndTimeout={act.endTimeout}
        />
        <ControlStrip
          state={state}
          events={events}
          unit={unit}
          setChoiceAt={config.setChoiceAt ?? 8}
          formatLabel={`${presetLabel(format)} · ${seriesLabel(format.gamesToWin)}`}
          onFormat={access.canEditMatch ? () => setSheet('format') : undefined}
          isEndsChangeDue={windows.isEndsChangeDue}
          onChangeEnds={act.flipEnds}
          sport={sport}
          surfaceClass={surfaceClass}
          onPickColor={(id) =>
            prefs.setCourtColors((c) => ({ ...c, [sport]: id }))
          }
          layout={layout}
          onToggleLayout={
            isSquash
              ? undefined
              : () =>
                  prefs.setLayout(
                    layout === 'stacked' ? 'sideBySide' : 'stacked'
                  )
          }
        />
        <CourtFrame
          sport={sport}
          layout={layout}
          order={order}
          views={views}
          surfaceClass={surfaceClass}
          servingSide={state.servingSide}
          serverCourt={state.serverCourt}
          onTap={act.tap}
          overlay={
            loaded && !access.canScore ? (
              <ViewOnlyOverlay matchId={matchId} />
            ) : !scorer.isActive ? (
              <TakeOverOverlay onClaim={claim} />
            ) : null
          }
        />
        {access.canScore && (
          <ControlFooter
            isSetup={isSetup}
            showEnds={
              !isSquash &&
              (windows.isPreMatch ||
                windows.isGameStart ||
                windows.isEndsChangeDue)
            }
            isSideBySide={layout === 'sideBySide'}
            serveFirstName={name(otherSide(state.servingSide))}
            onSwapEnds={act.swapEnds}
            onSwapServer={act.swapServer}
            onUndo={act.undo}
            onCorrect={() => setSheet('correct')}
            serveBox={
              config.serveBox === 'choice' &&
              state.serveRun === 0 &&
              !state.matchOver
                ? state.serverCourt === 'right'
                  ? 'left'
                  : 'right'
                : null
            }
            onServeBox={act.chooseServeBox}
            setChoice={
              state.awaitingSetChoice && !state.matchOver
                ? {
                    chooser: name(otherSide(state.servingSide)),
                    at: config.setChoiceAt ?? 8,
                  }
                : null
            }
            onSetChoice={act.chooseGameTarget}
            partnerSwaps={partnerSwaps({
              state,
              windows,
              isDoubles: meta.isDoubles,
              isTableTennisChoice,
              canEditMatch: access.canEditMatch,
              players: names.players,
              cellsFor: (side) => views[side].cells,
              orientationFor: (side) => orientationOf(layout, order, side),
            })}
            partnerSwapTitle={
              isTableTennisChoice
                ? 'Choose which partner serves first this game'
                : 'Swap which partner starts in the right service court'
            }
            onSwapPartners={act.swapPartners}
          />
        )}
      </div>

      {canAct && state.matchOver && (
        <MatchOverDialog
          endReason={state.endReason}
          winnerName={state.winner ? name(state.winner) : ''}
          gamesWon={state.gamesWon}
          onRematch={() => router.navigate({ href: `/new?rematch=${matchId}` })}
          onBack={back}
          onUndo={act.undo}
        />
      )}
      {canAct && !state.matchOver && state.betweenGames && (
        <GameOverDialog
          unit={unit}
          gameNumber={state.games.length}
          winnerName={name(lastGame.a > lastGame.b ? 'A' : 'B')}
          game={lastGame}
          gamesWon={state.gamesWon}
          sidesSwapped={prefs.sidesSwapped}
          showEnds={!isSquash}
          onSwapEnds={act.flipEnds}
          onStartNext={act.startNextGame}
          onUndo={act.undo}
        />
      )}
      {showToss && (
        <TossDialog
          isDoubles={meta.isDoubles}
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
        on={{ ...act, openCorrection: () => setSheet('correct') }}
      />
      <ScoreCorrectSheet
        open={sheet === 'correct'}
        onOpenChange={close}
        games={state.games}
        gamesWon={state.gamesWon}
        gamesToWin={config.gamesToWin}
        unit={unit}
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
