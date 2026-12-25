import {
  canLogPartnerSwap,
  type GameScore,
  resetGame,
  type ScoreChange,
  type SideId,
  swapTeamPlayers,
  matchStartEvent,
  mercyWinner,
  nextGameEvent,
  isPreMatchLog,
  otherSide,
  typeScore,
  undoLog,
} from '@sb/engine';
import type { NewMatchEvent } from '@sb/sync';
import { type HapticKind, usePlatform } from './platform';
import type { ControlMatch } from './use-control-match';
import type { ControlPrefs } from './use-control-prefs';

/** Every scoring action on the court, each behind the write and active-scorer
 *  gates. Visual-only actions (the ends flip) stay open to read-only viewers
 *  so they can orient the court to their seat. */
export function useControlActions(
  { row, match }: ControlMatch,
  prefs: ControlPrefs
) {
  const { toast, haptic } = usePlatform();
  const { state, events, config, append, replace } = match;
  const isDoubles = row.meta.isDoubles;

  const canWrite = () => {
    if (!row.access.canScore) return false;
    if (row.scorer.isActive) return true;
    toast(
      'info',
      "Another device is scoring. Tap 'Score from this device' first."
    );
    return false;
  };
  const emit = (event: NewMatchEvent, buzz: HapticKind = 'point') => {
    if (!canWrite()) return;
    haptic(buzz);
    append(event);
  };
  // A fresh log keeps the ends as they are unless told otherwise.
  const restart = (serverSide: SideId, isSwapped = state.sidesSwapped) => {
    replace([]);
    append(matchStartEvent(serverSide, isDoubles));
    if (isSwapped) append({ type: 'sides.swap' });
  };
  const setScore = ({ log, event }: ScoreChange) => {
    if (!canWrite()) return;
    haptic('undo');
    if (log.length < events.length) replace(log);
    if (event) append(event);
  };
  const firstServer = () =>
    events[0]?.type === 'match.start' ? events[0].serverSide : 'A';
  const isPreMatch = isPreMatchLog(events);

  return {
    claimScoring() {
      const failed = () =>
        toast('error', "Couldn't take over scoring. Try again.");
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
      haptic('undo');
      replace(undoLog(events, state));
    },
    resetMatch() {
      if (!canWrite()) return;
      haptic('undo');
      prefs.setSidesSwapped(false);
      restart('A', false);
    },
    resetGame: () => setScore(resetGame(events, config)),
    correctScore: (games: GameScore[]) =>
      setScore(typeScore(events, config, games)),
    /** Table tennis: the players stop at 7–0, and the side ahead wins the game. */
    endAtSevenNil() {
      if (mercyWinner(state, config)) emit({ type: 'game.mercy' });
    },
    startNextGame: () => emit(nextGameEvent(state.doubles)),
    /** Change ends: logged, so the TV and every other device follow. Pre-match
     *  it also mirrors who serves first. A device that can't score only
     *  turns its own view, to match where its viewer sits. */
    swapEnds() {
      if (!row.access.canScore) {
        haptic('select');
        prefs.setSidesSwapped((swapped) => !swapped);
        return;
      }
      if (!canWrite()) return;
      haptic('select');
      if (isPreMatch) restart(otherSide(firstServer()), !state.sidesSwapped);
      else append({ type: 'sides.swap' });
    },
    swapServer() {
      if (!isPreMatch || !canWrite()) return;
      haptic('select');
      restart(otherSide(firstServer()));
    },
    swapPartners(side: SideId) {
      // Once the match has begun a swap is an event, since renaming would
      // rewrite who played the rallies before it. In table-tennis doubles it
      // is the serving pair's choice.
      if (config.serveRule === 'alternate' && state.doubles && !isPreMatch) {
        emit({ type: 'serve.choose', slot: state.serverSlot === 1 ? 2 : 1 });
        return;
      }
      if (!isPreMatch && canLogPartnerSwap(state, config)) {
        emit({ type: 'partners.swap', side }, 'select');
        return;
      }
      haptic('select');
      void row
        .updateMeta(swapTeamPlayers(row.meta.players, row.meta.teamNames, side))
        .catch(() => toast('error', "Couldn't swap the players. Try again."));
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
  };
}

export type ControlActions = ReturnType<typeof useControlActions>;
