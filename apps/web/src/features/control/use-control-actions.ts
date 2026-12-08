import {
  type GameScore,
  type SideId,
  swapTeamPlayers,
  matchStartEvent,
  isPreMatchLog,
  otherSide,
  undoLog,
} from '@sb/engine';
import type { NewMatchEvent } from '@sb/sync';
import { toast } from '@/components/ui/toast';
import { useVibrate } from '@/hooks/use-vibrate';
import type { ControlPrefs } from './use-control-prefs';
import type { useControlMatch } from './use-control-match';

type ControlMatch = ReturnType<typeof useControlMatch>;

export type TossResult = {
  serverSide: SideId;
  /** Doubles: which partner of each pair starts (slot 1 unless swapped). */
  serverSlot?: 1 | 2;
  receiverSlot?: 1 | 2;
};

/** Every scoring action on /control, each behind the write and active-scorer
 *  gates. Visual-only actions (the ends flip) stay open to read-only viewers
 *  so they can orient the court to their seat. */
export function useControlActions(
  { row, match }: ControlMatch,
  prefs: ControlPrefs
) {
  const { vibrate } = useVibrate();
  const { state, events, config, append, replace } = match;
  const isDoubles = row.meta.isDoubles;

  const canWrite = () => {
    if (!row.access.canScore) return false;
    if (row.scorer.isActive) return true;
    toast.info(
      "Another device is scoring. Tap 'Score from this device' first."
    );
    return false;
  };
  const emit = (event: NewMatchEvent, buzz = 10) => {
    if (!canWrite()) return;
    vibrate(buzz);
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
      const failed = () =>
        toast.error("Couldn't take over scoring. Try again.");
      row
        .claimScoring(row.access.writeToken)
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
      vibrate(20);
      replace(undoLog(events, state));
    },
    resetMatch() {
      if (!canWrite()) return;
      vibrate(20);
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
        20
      );
    },
    correctScore(games: GameScore[], gamesWon: GameScore) {
      // The sheet edits games and sets; carry the live point tier through or
      // a tennis set fix resets the game in progress.
      emit({
        type: 'score.correct',
        games,
        gamesWon,
        ...(config.scoring === 'tennis' && { points: state.points }),
      });
    },
    startNextGame: () => emit({ type: 'game.end' }),
    /** Change ends: logged, so the TV and every other device follow. Pre-match
     *  it also mirrors who serves first. A device that can't score only
     *  turns its own view, to match where its viewer sits. */
    swapEnds() {
      if (!row.access.canScore) {
        vibrate(10);
        prefs.setSidesSwapped((swapped) => !swapped);
        return;
      }
      if (!canWrite()) return;
      vibrate(10);
      if (isPreMatch) restart(otherSide(firstServer()), !state.sidesSwapped);
      else append({ type: 'sides.swap' });
    },
    swapServer() {
      if (!isPreMatch || !canWrite()) return;
      vibrate(10);
      restart(otherSide(firstServer()));
    },
    swapPartners(side: SideId) {
      // Table-tennis doubles after game one: the serving pair's choice is an
      // event, since renaming would rewrite who served in earlier games.
      if (config.serveRule === 'alternate' && state.doubles && !isPreMatch) {
        emit({ type: 'serve.choose', slot: state.serverSlot === 1 ? 2 : 1 });
        return;
      }
      vibrate(10);
      void row
        .updateMeta(swapTeamPlayers(row.meta.players, row.meta.teamNames, side))
        .catch(() => toast.error("Couldn't swap the players. Try again."));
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
    endTimeout() {
      if (state.timeout)
        emit({ type: 'timeout.end', side: state.timeout.side });
    },
    commitToss({ serverSide, serverSlot, receiverSlot }: TossResult) {
      prefs.setTossSeen(true);
      if (!canWrite()) return;
      // Slot 1 starts in the right court; picking slot 2 swaps the pair.
      let names = { players: row.meta.players, teamNames: row.meta.teamNames };
      if (serverSlot === 2)
        names = swapTeamPlayers(names.players, names.teamNames, serverSide);
      if (receiverSlot === 2)
        names = swapTeamPlayers(
          names.players,
          names.teamNames,
          otherSide(serverSide)
        );
      if (names.players !== row.meta.players) {
        void row
          .updateMeta(names)
          .catch(() => toast.error("Couldn't save the starting players."));
      }
      restart(serverSide);
      const server = row.names.teamNames[serverSide === 'A' ? 'a' : 'b'];
      toast.success(`${server || `Team ${serverSide}`} serves first`, {
        description: 'Wrong? Tap "Switch server" below the court.',
      });
    },
  };
}

export type ControlActions = ReturnType<typeof useControlActions>;
