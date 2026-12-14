import {
  canTypeResult,
  checkTypedResult,
  finalGameWinner,
  type GameScore,
  type RacquetConfig,
  typedResultConfig,
} from '@sb/engine';
import { isPresetId, type PlayerNames, sportLabel } from '@sb/sync';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import {
  type Club,
  type ClubMatch,
  correctTypedResult,
  saveTypedResult,
} from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import {
  hasClubPlayers,
  isFlippedFrom,
  type PairingGroup,
} from '@/lib/club-results';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import {
  GameLabel,
  SCORE_ROW,
  ScoreFigures,
  ScoreHead,
  ScoreInputs,
  type ScoreDraft,
} from './game-score-table';
import type { ResultEntry } from './pairing-row';
import { playedAt, teamName } from './result-row';

type Draft = ScoreDraft;
const NO_DRAFT: Draft = { a: '', b: '' };

/** One game as the list shows it. */
type GameItem = {
  match: ClubMatch;
  /** Every game of its match, in the match's own order of sides. */
  matchGames: GameScore[];
  /** Its place in its match. */
  index: number;
  /** From the group's side A; null for a match that ended before any game
   *  did (a walkover, one stopped in game 1), listed to be opened. */
  score: GameScore | null;
  isFlipped: boolean;
  isTyped: boolean;
};

const flip = (s: GameScore): GameScore => ({ a: s.b, b: s.a });

/** Both boxes filled and no game: a winner it can't have. */
const isBadDraft = (draft: Draft, cfg: RacquetConfig | null) => {
  const score = scoreOf(draft);
  return !!score && !!cfg && !finalGameWinner(score, cfg);
};

/** A second after `iso`, on the same day: an earlier day's game added now
 *  joins that day's row. Near midnight, halfway to it instead, so games
 *  added together still follow one another. */
const justAfter = (iso: string) => {
  const at = Date.parse(iso);
  const nextDay = new Date(at);
  nextDay.setHours(24, 0, 0, 0);
  const left = nextDay.getTime() - at;
  return new Date(at + Math.min(1000, Math.floor(left / 2))).toISOString();
};

/** The match's names in the club's spelling now: a player renamed since
 *  plays the next game under the new name. */
const currentNames = (club: Club, match: ClubMatch): PlayerNames => {
  const names = { ...match.players };
  for (const [slot, id] of Object.entries(match.slots)) {
    const name = club.players.find((player) => player.id === id)?.name;
    if (name) names[slot as keyof PlayerNames] = name;
  }
  return names;
};

/** Both boxes filled: the game as numbers. */
const scoreOf = (draft: Draft): GameScore | null =>
  draft.a && draft.b ? { a: Number(draft.a), b: Number(draft.b) } : null;

/**
 * A pairing's games on a day, from its row in Results: each one listed and
 * opening its match page (where it's deleted, as in History). The owner
 * changes a typed score in place (saved on leaving its row) and types new
 * games, each saved as its own one-game result. Anyone else just reads it.
 * Scoring live starts from setup (Score live, or a result's Next game).
 */
export function PairingGamesDialog({
  club,
  accountId,
  group,
  isToday,
  open,
  onOpenChange,
}: {
  club: Club;
  /** The signed-in account when it runs the club (its owner or an admin):
   *  it sends results, and the server saves them under the club's owner.
   *  Null: read only. */
  accountId: string | null;
  group: PairingGroup<ResultEntry>;
  /** Today's: a game added now is played now. An earlier day's gets that
   *  day, just after its last game, so it joins the same row. */
  isToday: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const canRun = !!accountId;
  const newest = group.items[0]!;
  const items = [...group.items].reverse().flatMap((entry): GameItem[] => {
    const isFlipped = isFlippedFrom(entry, newest);
    const matchGames = entry.summary?.games ?? [];
    const base = {
      match: entry.match,
      matchGames,
      isFlipped,
      isTyped: !!entry.summary?.isTyped,
    };
    if (!matchGames.length) return [{ ...base, index: -1, score: null }];
    return matchGames.map((game, index) => ({
      ...base,
      index,
      score: isFlipped ? flip(game) : game,
    }));
  });
  const gameCount = items.filter((item) => item.score).length;
  const names = {
    a: teamName(newest.match, 'A'),
    b: teamName(newest.match, 'B'),
  };
  const sideA = names.a.split(' / ');
  const sideB = names.b.split(' / ');
  const keyOf = (item: Pick<GameItem, 'match' | 'index'>) =>
    `${item.match.id}:${item.index}`;

  // A saved typed score changed in place, per game, until it's saved.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  // New games, typed one under another: filling one opens the next.
  const [nexts, setNexts] = useState<Draft[]>([NO_DRAFT]);
  // The fixes being saved, by game, and whether new games are.
  const [fixing, setFixing] = useState<ReadonlySet<string>>(new Set());
  const [isSavingNew, setSavingNew] = useState(false);
  // The next game's score is what's typed here, so the cursor goes there
  // after each save. On opening only with a mouse: the sheet opens to look
  // at a pairing's games too, and a phone's keyboard would cover them.
  const newBoxes = useRef<(HTMLInputElement | null)[]>([]);
  const hasOpened = useRef(false);
  // Set by this sheet's own save: a game arriving from elsewhere moves
  // nobody's cursor.
  const isAfterSave = useRef(false);
  useEffect(() => {
    const isOpening = !hasOpened.current;
    hasOpened.current = true;
    if (isOpening) {
      if (!window.matchMedia('(pointer: fine)').matches) return;
    } else if (!isAfterSave.current) return;
    isAfterSave.current = false;
    const timer = setTimeout(() => {
      // Not away from a score being changed.
      const active = document.activeElement;
      const box = newBoxes.current[0];
      if (active instanceof HTMLInputElement && active !== box) {
        if (!newBoxes.current.includes(active)) return;
      }
      box?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [items.length]);

  const nextCfg = typedResultConfig(newest.match.sport_preset, 1);
  const checkNew = (draft: Draft) => {
    const score = scoreOf(draft);
    return score ? checkTypedResult([score], nextCfg) : null;
  };
  const typedNew = nexts.filter((draft) => draft.a !== '' || draft.b !== '');
  /** A row with one side's score: what's missing, as Add result says it. */
  const halfTyped = (draft: Draft, n: number) =>
    (draft.a === '') !== (draft.b === '')
      ? `Enter both scores for game ${n}.`
      : null;
  const canSaveNew =
    typedNew.length > 0 && typedNew.every((draft) => checkNew(draft)?.ok);
  const changeNew = (index: number, draft: Draft) =>
    setNexts((current) => {
      const next = current.map((d, i) => (i === index ? draft : d));
      // Once the last game is a score a game can finish on.
      if (index === next.length - 1 && checkNew(draft)?.ok) {
        next.push(NO_DRAFT);
      }
      return next;
    });
  // Enter goes to the next game's boxes (a finished score opens them); on
  // the empty last row, saves.
  const enterNew = (index: number) => {
    const below = newBoxes.current[index + 1];
    if (below) below.focus();
    else void saveNew();
  };
  const preset = newest.match.sport_preset;
  // A game whose players aren't all the club's would sit apart from this
  // pairing, not join the list.
  const isAddable =
    canRun &&
    isPresetId(preset) &&
    canTypeResult(nextCfg) &&
    hasClubPlayers(newest);

  /** A changed score checked with the rest of its match's games. */
  const checkFix = (item: GameItem, draft: Draft) => {
    const score = scoreOf(draft);
    if (!score || item.index < 0) return null;
    const cfg = typedResultConfig(
      item.match.sport_preset,
      item.match.gamesToWin
    );
    return checkTypedResult(
      item.matchGames.map((game, index) =>
        index === item.index ? (item.isFlipped ? flip(score) : score) : game
      ),
      cfg,
      { isStopAllowed: true }
    );
  };
  const forget = (key: string) =>
    setDrafts(({ [key]: _gone, ...rest }) => rest);
  const setFixingKey = (key: string, isOn: boolean) =>
    setFixing((current) => {
      const next = new Set(current);
      if (isOn) next.add(key);
      else next.delete(key);
      return next;
    });

  // Each game is its own one-game result, saved in order. One saved leaves
  // the list as it goes, so a retry after a failure doesn't save it twice.
  const saveNew = async () => {
    if (!canSaveNew || !isPresetId(preset) || !accountId || isSavingNew) return;
    setSavingNew(true);
    // An earlier day's games go just after its last, in the order typed.
    let at = isToday ? undefined : playedAt(newest.match);
    try {
      for (const draft of typedNew) {
        const check = checkNew(draft);
        if (!check?.ok) continue;
        if (at) at = justAfter(at);
        await saveTypedResult({
          club,
          accountId,
          format: { preset, bestOf: 1 },
          isDoubles: newest.match.is_doubles,
          names: currentNames(club, newest.match),
          slots: newest.match.slots,
          games: check.games,
          gamesWon: check.gamesWon,
          playedAt: at,
        });
        // The boxes are locked while saving, so this draft is the one typed.
        setNexts((current) => {
          const left = current.filter((d) => d !== draft);
          return left.some((d) => !d.a && !d.b) ? left : [...left, NO_DRAFT];
        });
        isAfterSave.current = true;
      }
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't save the game"));
    } finally {
      setSavingNew(false);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.matches.ownedAll(accountId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.clubs.latest(club.id),
      });
      // A game saved without a connection shows from this device meanwhile.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.device.queuedMatches(),
      });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.clubs.matches(club.id),
      });
    }
  };

  // Leaving a changed score's row saves it, when it's a score; one that
  // isn't stays to be fixed, its reason under it.
  const saveFix = async (item: GameItem) => {
    const key = keyOf(item);
    const draft = drafts[key];
    const score = item.score;
    if (!draft || !score || fixing.has(key)) return;
    const isSame = draft.a === String(score.a) && draft.b === String(score.b);
    if (isSame) return forget(key);
    const check = checkFix(item, draft);
    if (!check?.ok) return;
    const matchId = item.match.id;
    setFixingKey(key, true);
    try {
      await correctTypedResult(matchId, check.games, check.gamesWon);
      await queryClient.invalidateQueries({
        queryKey: [...queryKeys.matches.all, 'summaries'],
        predicate: (query) => query.queryKey.includes(matchId),
      });
      // Its boxes were locked while saving: the draft is the one saved.
      forget(key);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't fix the score"));
    } finally {
      setFixingKey(key, false);
    }
  };
  /** Closing, or leaving for a game's page, keeps changed scores. */
  const saveFixes = () => {
    for (const item of items) {
      if (drafts[keyOf(item)]) void saveFix(item);
    }
  };
  const close = () => {
    saveFixes();
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog
      open={open}
      // Saves carry on after it closes.
      onOpenChange={(isOpen) => {
        if (isOpen) onOpenChange(true);
        else close();
      }}
      title="Games"
      description={`${group.day} · ${sportLabel(newest.sport)}`}
      className="sm:max-w-md"
      // The scroll area reaches the dialog's edge, its scrollbar with it.
      bodyClassName="-mx-6 flex max-h-[60dvh] flex-col overflow-y-auto px-6"
      footer={
        <>
          <Button variant="outline" onClick={close}>
            Done
          </Button>
          {isAddable && (
            <Button
              disabled={!canSaveNew || isSavingNew}
              onClick={() => void saveNew()}
            >
              {isSavingNew && <Loader2 className="animate-spin" />}
              {typedNew.length > 1
                ? `Save ${typedNew.length} games`
                : 'Save game'}
            </Button>
          )}
        </>
      }
    >
      <ScoreHead a={sideA} b={sideB} />
      <ul className="flex flex-col divide-y divide-border">
        {items.map((item, at) => {
          const key = keyOf(item);
          const draft = drafts[key];
          const check = draft ? checkFix(item, draft) : null;
          const score = item.score;
          // Its number among the games, past any match without one.
          const n = items.slice(0, at + 1).filter((i) => i.score).length;
          // One still on this device is fixed once the server has it.
          const isFixable =
            item.isTyped && canRun && !!score && !item.match.isOnDevice;
          const isFixing = fixing.has(key);
          return (
            <li key={key} className="flex flex-col">
              <div
                className={cn(SCORE_ROW, 'px-1')}
                // Leaving the row (not moving between its two boxes) saves.
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    void saveFix(item);
                  }
                }}
              >
                {score ? (
                  <GameLabel n={n} isCurrent={!!draft} />
                ) : (
                  <span className="text-sm text-fg-muted">–</span>
                )}
                {!score ? (
                  <span className="col-span-3 text-center text-xs text-fg-muted">
                    No game finished
                  </span>
                ) : isFixable ? (
                  <ScoreInputs
                    n={n}
                    names={names}
                    draft={draft ?? { a: String(score.a), b: String(score.b) }}
                    max={
                      typedResultConfig(
                        item.match.sport_preset,
                        item.match.gamesToWin
                      ).cap ?? 99
                    }
                    isBad={!!check && !check.ok}
                    isPlain
                    disabled={isFixing}
                    onChange={(next) =>
                      setDrafts((current) => ({ ...current, [key]: next }))
                    }
                    onEnter={() => void saveFix(item)}
                    // Only a change to undo; otherwise Escape closes.
                    onEscape={draft ? () => forget(key) : undefined}
                  />
                ) : (
                  <ScoreFigures a={score.a} b={score.b} />
                )}
                <span className="flex items-center justify-end gap-0.5 text-xs text-fg-muted">
                  {isFixing ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      {!item.isTyped && 'live'}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={score ? `Open game ${n}` : 'Open match'}
                        className="rounded-full text-fg-subtle"
                        // Its row keeps focus, so its change saves here.
                        onClick={() => void saveFix(item)}
                        render={
                          <Link
                            to="/m/$id"
                            params={{ id: item.match.id }}
                            state={{ fromClub: club.id }}
                          />
                        }
                      >
                        <ChevronRight />
                      </Button>
                    </>
                  )}
                </span>
              </div>
              <Problem
                reason={
                  check && !check.ok
                    ? check.reason
                    : draft
                      ? halfTyped(draft, n)
                      : null
                }
              />
            </li>
          );
        })}
        {isAddable &&
          nexts.map((draft, index) => {
            const check = checkNew(draft);
            const n = gameCount + index + 1;
            return (
              <li key={index} className="flex flex-col">
                <div className={cn(SCORE_ROW, 'px-1')}>
                  <GameLabel n={n} isCurrent />
                  <ScoreInputs
                    n={n}
                    names={names}
                    draft={draft}
                    max={nextCfg.cap ?? 99}
                    isBad={isBadDraft(draft, nextCfg)}
                    disabled={isSavingNew}
                    firstRef={(box) => {
                      newBoxes.current[index] = box;
                    }}
                    onChange={(next) => changeNew(index, next)}
                    onEnter={() => enterNew(index)}
                  />
                  <span />
                </div>
                <Problem
                  reason={
                    check && !check.ok ? check.reason : halfTyped(draft, n)
                  }
                />
              </li>
            );
          })}
      </ul>
    </ResponsiveDialog>
  );
}

function Problem({ reason }: { reason: string | null }) {
  if (!reason) return null;
  return (
    <p role="alert" className="px-1 pb-2 text-xs text-destructive">
      {reason}
    </p>
  );
}
