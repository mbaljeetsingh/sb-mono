import {
  type GameScore,
  matchStartEvent,
  isPreMatchLog,
  otherSide,
  type SideId,
  swapTeamPlayers,
  undoLog,
} from '@sb/engine';
import type { NewMatchEvent } from '@sb/sync';

import { toast } from '@/components/toast';
import { haptics } from '@/lib/haptics';
import type { ControlPrefs } from './use-control-prefs';
import type { ControlMatch } from './use-control-match';

/** Every scoring action on the court, each behind the write and
 *  active-scorer gates. The ends flip is visual, so it stays open to
 *  read-only viewers. Mirrors apps/web's use-control-actions.ts. */
export function useControlActions(
  { row, match }: ControlMatch,
  prefs: ControlPrefs
) {
  const { state, events, config, append, replace } = match;
  const isDoubles = row.meta.isDoubles;

  const canWrite = () => {
    if (!row.access.canScore) return false;
    if (row.scorer.isActive) return true;
    toast("Another device is scoring. Tap 'Score from this device' first.");
    return false;
  };
  const emit = (event: NewMatchEvent, buzz = haptics.point) => {
    if (!canWrite()) return;
    buzz();
    append(event);
  };
  // A fresh log keeps the ends as they are unless told otherwise.
  const restart = (serverSide: SideId, isSwapped = state.sidesSwapped) => {
    replace([]);
    append(matchStartEvent(serverSide, isDoubles));
    if (isSwapped) append({ type: 'sides.swap' });
  };
  const firstServer = () =>
    events[0]?.type === 'match.start' ? events[0].serverSide : 'A';
  const isPreMatch = isPreMatchLog(events);

  return {
    claimScoring() {
      const failed = () => toast("Couldn't take over scoring. Try again.");
      row
        .claimScoring()
        .then((ok) => ok || failed())
        .catch(failed);
    },
    tap(side: SideId) {
      // Timeouts and suspensions pause play; cards don't.
      if (state.matchOver || state.betweenGames) return;
      if (state.timeout || state.suspended) return;
      emit({ type: 'point', side });
    },
    undo() {
      if (!canWrite()) return;
      haptics.undo();
      replace(undoLog(events, state));
    },
    resetMatch() {
      if (!canWrite()) return;
      haptics.undo();
      prefs.setSidesSwapped(false);
      restart('A', false);
    },
    /** Zero the live game, keeping finished ones. Under tennis scoring the
     *  live entry is the whole set, so the game is the point tier. */
    resetGame() {
      const isTennis = config.scoring === 'tennis';
      emit(
        {
          type: 'score.correct',
          games: isTennis
            ? state.games
            : [...state.games.slice(0, -1), { a: 0, b: 0 }],
          gamesWon: state.gamesWon,
          ...(isTennis && { points: { a: 0, b: 0 } }),
          reason: 'Reset current game',
        },
        haptics.undo
      );
    },
    correctScore(games: GameScore[], gamesWon: GameScore) {
      // The sheet edits games and sets; carry the live point tier through
      // or a tennis set fix resets the game in progress.
      emit(
        {
          type: 'score.correct',
          games,
          gamesWon,
          ...(config.scoring === 'tennis' && { points: state.points }),
        },
        haptics.undo
      );
    },
    startNextGame: () => emit({ type: 'game.end' }),
    endTimeout() {
      if (state.timeout)
        emit({ type: 'timeout.end', side: state.timeout.side });
    },
    /** Change ends: logged, so the TV and every other device follow. Pre-match
     *  it also mirrors who serves first. A device that can't score only
     *  turns its own view, to match where its viewer sits. */
    swapEnds() {
      if (!row.access.canScore) {
        haptics.select();
        prefs.setSidesSwapped(!prefs.sidesSwapped);
        return;
      }
      if (!canWrite()) return;
      haptics.select();
      if (isPreMatch) restart(otherSide(firstServer()), !state.sidesSwapped);
      else append({ type: 'sides.swap' });
    },
    swapServer() {
      if (!isPreMatch || !canWrite()) return;
      haptics.select();
      restart(otherSide(firstServer()));
    },
    swapPartners(side: SideId) {
      // Table-tennis doubles after game one: the serving pair's choice is an
      // event, since renaming would rewrite who served in earlier games.
      if (config.serveRule === 'alternate' && state.doubles && !isPreMatch) {
        emit({ type: 'serve.choose', slot: state.serverSlot === 1 ? 2 : 1 });
        return;
      }
      haptics.select();
      row
        .updateMeta(swapTeamPlayers(row.meta.players, row.meta.teamNames, side))
        .catch(() => toast("Couldn't swap the players. Try again."));
    },
    chooseServeBox: () =>
      emit({
        type: 'serve.box',
        court: state.serverCourt === 'right' ? 'left' : 'right',
      }),
    chooseGameTarget: (to: number) => emit({ type: 'game.target', to }),
    walkover: (winner: SideId) => emit({ type: 'walkover', winner }),
    retirement: (retiring: SideId) => emit({ type: 'retirement', retiring }),
    penalty: (side: SideId, card: 'yellow' | 'red' | 'black') =>
      emit({ type: 'penalty', side, card }),
    timeout: (side: SideId, kind: 'standard' | 'medical') =>
      emit({ type: 'timeout.start', side, kind }),
  };
}

export type ControlActions = ReturnType<typeof useControlActions>;
