import type { ControlActions, ControlMatch, ControlPrefs } from '@sb/app';
import { useOnline } from '@sb/sync/react';
import {
  type SideId,
  unitNoun,
  canLogPartnerSwap,
  completedGames,
  mercyWinner,
  openServeBox,
  otherSide,
  pointChip,
  pointWords,
  scoreLabel,
  serverNumber,
  setGames,
  stripLabel,
  swapWindows,
  partnerSwaps,
  boundaryTitle,
  scoreLine,
  scoringCall,
  serveSentence,
  undoSummary,
  gameEndBoundary,
  matchDescription,
} from '@sb/engine';
import { useMemo } from 'react';
import type { LayoutMode } from '@sb/app';
import { sportIdFromPreset, sportLabel } from '@sb/sync';
import type { ContextModel } from './context-actions';
import type { Boundary } from './game-end-bar';
import type { ScoringCourtModel } from './scoring-court';
import type { RailInfo } from './team-rail';

type Control = ControlMatch;
type Actions = ControlActions;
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
  const reduce = preset.reducer;
  const windows = useMemo(
    () => swapWindows(events, state, { reduce, config }),
    [events, state, reduce, config]
  );
  // The logged ends, turned once more if this viewer flipped their own view.
  const nearSide: SideId =
    state.sidesSwapped !== prefs.sidesSwapped ? 'B' : 'A';
  const canAct = access.canScore && scorer.isActive;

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
  const boundary: Boundary | null =
    isBoundary && canAct
      ? gameEndBoundary(events, reduce, config, state, team)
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
    canEndAtSevenNil: !isPaused && mercyWinner(state, config) !== null,
    partnerSwaps: partnerSwaps({
      state,
      windows,
      isDoubles: meta.isDoubles,
      isTableTennisChoice,
      isLogged: !windows.isPreMatch && canLogPartnerSwap(state, config),
      canEditMatch: access.canEditMatch,
      players: names.players,
      nearSide,
    }),
    partnerSwapTitle: isTableTennisChoice
      ? 'Choose which partner serves first this game'
      : 'Swap which partner starts in the right service court',
  };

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
      description: matchDescription(sportLabel(sport), meta.isDoubles, config),
    },
    undo: undoSummary(events, reduce, config, team),
    boundary,
    isEndsChangeDue: windows.isEndsChangeDue,
    breakSeconds: preset.breakSeconds,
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
