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
  /** From the group's side A. */
  score: GameScore;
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
 *  joins that day's row, even after a game played just before midnight. */
const justAfter = (iso: string) => {
  const at = Date.parse(iso);
  const nextDay = new Date(at);
  nextDay.setHours(24, 0, 0, 0);
  return new Date(Math.min(at + 1000, nextDay.getTime() - 1)).toISOString();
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
 * fixes a typed score with its pencil and types the next game, saved as its
 * own one-game result; stays open for several. Anyone else just reads it.
 * Scoring live starts from setup (Score live, or a result's Next game).
 */
export function PairingGamesDialog({
  club,
  ownerId,
  group,
  isToday,
  open,
  onOpenChange,
}: {
  club: Club;
  /** The club's owner, signed in here; none: read only. */
  ownerId: string | null;
  group: PairingGroup<ResultEntry>;
  /** Today's: a game added now is played now. An earlier day's gets that
   *  day, just after its last game, so it joins the same row. */
  isToday: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const isOwner = !!ownerId;
  const newest = group.items[0]!;
  const items: GameItem[] = [...group.items].reverse().flatMap((entry) => {
    const isFlipped = isFlippedFrom(entry, newest);
    const matchGames = entry.summary?.games ?? [];
    return matchGames.map((game, index) => ({
      match: entry.match,
      matchGames,
      index,
      score: isFlipped ? flip(game) : game,
      isFlipped,
      isTyped: !!entry.summary?.isTyped,
    }));
  });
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
  const [saving, setSaving] = useState<string | null>(null);
  const close = () => onOpenChange(false);
  // The next game's score is what's typed here, so the cursor goes there
  // after each save. On opening only with a mouse: the sheet opens to look
  // at a pairing's games too, and a phone's keyboard would cover them.
  const newBoxes = useRef<(HTMLInputElement | null)[]>([]);
  const hasOpened = useRef(false);
  useEffect(() => {
    const isOpening = !hasOpened.current;
    hasOpened.current = true;
    if (isOpening && !window.matchMedia('(pointer: fine)').matches) return;
    const timer = setTimeout(() => newBoxes.current[0]?.focus(), 50);
    return () => clearTimeout(timer);
  }, [items.length]);

  const nextCfg = typedResultConfig(newest.match.sport_preset, 1);
  const checkNew = (draft: Draft) => {
    const score = scoreOf(draft);
    return score ? checkTypedResult([score], nextCfg) : null;
  };
  const typedNew = nexts.filter((draft) => draft.a !== '' || draft.b !== '');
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
  // Enter goes to the next game's boxes; on the last one, saves.
  const enterNew = (index: number) => {
    const below = newBoxes.current[index + 1];
    if (below) below.focus();
    else void saveNew();
  };
  const preset = newest.match.sport_preset;
  // A game whose players aren't all the club's would sit apart from this
  // pairing, not join the list.
  const isAddable =
    isOwner &&
    isPresetId(preset) &&
    canTypeResult(nextCfg) &&
    hasClubPlayers(newest);

  /** A changed score checked with the rest of its match's games. */
  const checkFix = (item: GameItem, draft: Draft) => {
    const score = scoreOf(draft);
    if (!score) return null;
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

  // Each game is its own one-game result, saved in order. One saved leaves
  // the list as it goes, so a retry after a failure doesn't save it twice.
  const saveNew = async () => {
    if (!canSaveNew || !isPresetId(preset) || !ownerId || saving) return;
    setSaving('next');
    // An earlier day's games go just after its last, in the order typed.
    let at = isToday ? undefined : playedAt(newest.match);
    try {
      for (const draft of typedNew) {
        const check = checkNew(draft);
        if (!check?.ok) continue;
        if (at) at = justAfter(at);
        await saveTypedResult({
          club,
          ownerId,
          format: { preset, bestOf: 1 },
          isDoubles: newest.match.is_doubles,
          names: currentNames(club, newest.match),
          slots: newest.match.slots,
          games: check.games,
          gamesWon: check.gamesWon,
          playedAt: at,
        });
        setNexts((current) => {
          const left = current.filter((d) => d !== draft);
          return left.some((d) => !d.a && !d.b) ? left : [...left, NO_DRAFT];
        });
      }
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't save the game"));
    } finally {
      setSaving(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.matches.ownedAll(ownerId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.clubs.latest(club.id),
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
    if (!draft || saving) return;
    const isSame =
      draft.a === String(item.score.a) && draft.b === String(item.score.b);
    if (isSame) return forget(key);
    const check = checkFix(item, draft);
    if (!check?.ok) return;
    const matchId = item.match.id;
    setSaving(key);
    try {
      await correctTypedResult(matchId, check.games, check.gamesWon);
      await queryClient.invalidateQueries({
        queryKey: [...queryKeys.matches.all, 'summaries'],
        predicate: (query) => query.queryKey.includes(matchId),
      });
      forget(key);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't fix the score"));
    } finally {
      setSaving(null);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (saving) return;
        if (isOpen) onOpenChange(true);
        else close();
      }}
      dismissible={!saving}
      title="Games"
      description={`${group.day} · ${sportLabel(newest.sport)}`}
      className="sm:max-w-md"
      // The scroll area reaches the dialog's edge, its scrollbar with it.
      bodyClassName="-mx-6 flex max-h-[60dvh] flex-col overflow-y-auto px-6"
      footer={
        <>
          <Button variant="outline" disabled={!!saving} onClick={close}>
            Done
          </Button>
          {isAddable && (
            <Button
              disabled={!canSaveNew || !!saving}
              onClick={() => void saveNew()}
            >
              {saving === 'next' && <Loader2 className="animate-spin" />}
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
        {items.map((item, n) => {
          const key = keyOf(item);
          const draft = drafts[key];
          const check = draft ? checkFix(item, draft) : null;
          const isFixable = item.isTyped && isOwner;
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
                <GameLabel n={n + 1} isCurrent={!!draft} />
                {isFixable ? (
                  <ScoreInputs
                    n={n + 1}
                    names={names}
                    draft={
                      draft ?? {
                        a: String(item.score.a),
                        b: String(item.score.b),
                      }
                    }
                    max={
                      typedResultConfig(
                        item.match.sport_preset,
                        item.match.gamesToWin
                      ).cap ?? 99
                    }
                    isBad={!!check && !check.ok}
                    isPlain
                    onChange={(next) =>
                      setDrafts((current) => ({ ...current, [key]: next }))
                    }
                    onEnter={() => void saveFix(item)}
                    onEscape={() => forget(key)}
                  />
                ) : (
                  <ScoreFigures a={item.score.a} b={item.score.b} />
                )}
                <span className="flex items-center justify-end gap-0.5 text-xs text-fg-muted">
                  {saving === key ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      {!item.isTyped && 'live'}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Open game ${n + 1}`}
                        className="rounded-full text-fg-subtle"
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
              <Problem reason={check && !check.ok ? check.reason : null} />
            </li>
          );
        })}
        {isAddable &&
          nexts.map((draft, index) => {
            const check = checkNew(draft);
            const n = items.length + index + 1;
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
                    firstRef={(box) => {
                      newBoxes.current[index] = box;
                    }}
                    onChange={(next) => changeNew(index, next)}
                    onEnter={() => enterNew(index)}
                  />
                  <span />
                </div>
                <Problem reason={check && !check.ok ? check.reason : null} />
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
