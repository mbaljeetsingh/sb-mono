import { type SideId, unitNoun } from '@sb/engine';
import { useMemo } from 'react';
import { useOnline } from '@/hooks/use-online';
import type { LayoutMode } from '@/lib/layout-mode';
import { SPORTS, sportIdFromPreset } from '@/lib/sports';
import {
  completedGames,
  lastPointWinner,
  openServeBox,
  otherSide,
  pointChip,
  pointWords,
  scoreLabel,
  serverNumber,
  setGames,
  stripLabel,
  swapWindows,
} from './control-derive';
import type { ContextModel } from './context-actions';
import type { Boundary } from './game-end-bar';
import { partnerSwaps } from './partner-swaps';
import type { ScoringCourtModel } from './scoring-court';
import {
  BREAK_SECONDS,
  boundaryTitle,
  earlyEndUndo,
  scoreLine,
  scoringCall,
  serveSentence,
  standing,
  undoSummary,
  undoTarget,
} from './scoring-text';
import type { RailInfo } from './team-rail';
import type { useControlActions } from './use-control-actions';
import type { useControlMatch } from './use-control-match';
import type { ControlPrefs } from './use-control-prefs';

type Control = ReturnType<typeof useControlMatch>;
type Actions = ReturnType<typeof useControlActions>;
const key = (side: SideId) => (side === 'A' ? 'a' : 'b');

/** Everything the four scoring layouts draw, derived once from the match. */
export function useScoringParts(
  control: Control,
  prefs: ControlPrefs,
  act: Actions,
  mode: LayoutMode
) {
  const { row, match } = control;
  const { state, config, events, preset } = match;
  const { names, access, scorer, meta, format } = row;
  const isOnline = useOnline();
  const sport = sportIdFromPreset(format.preset);
  const isSquash = sport === 'squash';
  const unit = unitNoun(config);
  const windows = swapWindows(events, state);
  const nearSide: SideId = prefs.sidesSwapped ? 'B' : 'A';
  const canAct = access.canScore && scorer.isActive;
  const reduce = preset.reducer;

  const who = useMemo(() => {
    const team = (side: SideId) =>
      names.teamNames[key(side)]?.trim() || `Team ${side}`;
    const player = (side: SideId, slot: 1 | 2) =>
      names.players[`${key(side)}${slot}`]?.trim() || team(side);
    return { team, player };
  }, [names.teamNames, names.players]);
  const { team } = who;

  const rail = (side: SideId): RailInfo => {
    const chip = pointChip(state, side);
    return {
      side,
      name: team(side),
      gamesWon: state.gamesWon[key(side)],
      gamesToWin: config.gamesToWin,
      cards: state.cards[key(side)],
      setGames: setGames(state, config, side),
      point: chip && !state.matchOver ? pointWords(chip) : null,
    };
  };
  const rails = { A: rail('A'), B: rail('B') };
  const pointSide = (['A', 'B'] as const).find((s) => rails[s].point);

  const isOver = state.matchOver;
  const isBoundary = (state.betweenGames || isOver) && !windows.isPreMatch;
  const isPaused = isBoundary || !!state.timeout || state.suspended;
  const isBetween = state.betweenGames && !isOver;
  const number = serverNumber(state, config, state.servingSide);
  const court: ScoringCourtModel = {
    sport,
    isDoubles: meta.isDoubles,
    nearSide,
    seat: state,
    names: {
      teamNames: { a: team('A'), b: team('B') },
      playerNames: names.players,
    },
    scores: {
      a: String(scoreLabel(state, config, 'A')),
      b: String(scoreLabel(state, config, 'B')),
    },
    colorId: prefs.courtColors[sport],
    isPaused,
    chipLabels: number ? { serving: `Serving · ${number}` } : undefined,
    onZone: (zone) => {
      if (zone.kind === 'half') act.tap(zone.side);
    },
  };

  const title = boundaryTitle(state, config);
  const lastWinner = lastPointWinner(events) ?? title.winner ?? 'A';
  const early = earlyEndUndo(events, state, reduce, config, lastWinner);
  const boundary: Boundary | null =
    isBoundary && canAct
      ? {
          lead: title.lead,
          winner: title.winner
            ? { side: title.winner, name: team(title.winner) }
            : null,
          detail: isOver
            ? state.endReason && state.endReason !== 'normal'
              ? `Recorded as a ${state.endReason}. Court taps are paused.`
              : `${completedGames(state)
                  .map((g) => `${g.a}–${g.b}`)
                  .join(
                    ', '
                  )}. Court taps are paused, so check the last rally before you finish.`
            : `${scoreLine(state, config, title.winner ?? 'A')}, ${standing(state, config, team)}. Court taps are paused until ${unit} ${state.games.length + 1} starts, so a stray tap can’t score it.`,
          undoLabel: early?.label ?? 'Undo point',
          backTo: `Back to ${early ? early.backTo : undoTarget(events, reduce, config, lastWinner)}`,
          isMatchOver: isOver,
          nextLabel: isOver
            ? 'Finish'
            : `Start ${unit} ${state.games.length + 1}`,
        }
      : null;

  const isTableTennisChoice =
    config.serveRule === 'alternate' && state.doubles && !windows.isPreMatch;
  const context: ContextModel = {
    isPreMatch: windows.isPreMatch && !isOver,
    showEnds:
      !isSquash &&
      (windows.isPreMatch || windows.isGameStart || windows.isEndsChangeDue),
    isEndsChangeDue: windows.isEndsChangeDue,
    serveFirstName: team(otherSide(state.servingSide)),
    serveBox: openServeBox(state, config),
    setChoice:
      state.awaitingSetChoice && !isOver
        ? {
            chooser: team(otherSide(state.servingSide)),
            at: config.setChoiceAt ?? 8,
          }
        : null,
    partnerSwaps: partnerSwaps({
      state,
      windows,
      isDoubles: meta.isDoubles,
      isTableTennisChoice,
      canEditMatch: access.canEditMatch,
      players: names.players,
      nearSide,
    }),
    partnerSwapTitle: isTableTennisChoice
      ? 'Choose which partner serves first this game'
      : 'Swap which partner starts in the right service court',
  };

  const sportLabel = SPORTS.find((s) => s.id === sport)?.label ?? 'Match';
  const length =
    config.gamesToWin <= 1
      ? `one ${unit}`
      : `best of ${config.gamesToWin * 2 - 1} ${unit}s`;
  return {
    mode,
    sport,
    isSquash,
    /** Squash shares one court: there are no ends to change. */
    canChangeEnds: !isSquash,
    unit,
    nearSide,
    canAct,
    canScore: access.canScore,
    court,
    rails,
    pointPill: pointSide
      ? {
          side: pointSide,
          text: `${rails[pointSide].point}, ${team(pointSide)}`,
        }
      : null,
    // Between games the court still shows the finished game, so the strip
    // names it and the guard bar says the rest.
    completed: isBetween ? state.games.slice(0, -1) : completedGames(state),
    title: isBetween
      ? `${unit === 'set' ? 'Set' : 'Game'} ${state.games.length}`
      : (stripLabel(state, unit) ?? 'Match complete'),
    heading: {
      a: team('A'),
      b: team('B'),
      description: `${sportLabel} ${meta.isDoubles ? 'doubles' : 'singles'}, ${length}.`,
    },
    undo: early ? early.summary : undoSummary(events, reduce, config, team),
    boundary,
    breakSeconds: BREAK_SECONDS[sport],
    context: access.canScore && !boundary ? context : null,
    call: isBoundary
      ? {
          text: scoreLine(state, config, title.winner ?? 'A'),
          sentence: `${title.lead} ${title.winner ? team(title.winner) : ''}`,
        }
      : {
          text: scoringCall(state, config, team),
          sentence: serveSentence(state, sport, who),
        },
    sheet: { events, reduce, config, names: who },
    live: { isOver, pending: match.pendingCount, isOnline },
  };
}

export type ScoringParts = ReturnType<typeof useScoringParts>;
