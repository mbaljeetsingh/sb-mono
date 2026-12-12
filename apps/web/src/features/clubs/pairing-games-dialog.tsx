import {
  canTypeResult,
  checkTypedResult,
  finalGameWinner,
  type GameScore,
  type RacquetConfig,
  typedResultConfig,
} from '@sb/engine';
import { isPresetId, type PlayerNames, sportLabel } from '@sb/sync';
import { forgetMatchPrefs } from '@sb/app';
import { useSyncClient } from '@sb/sync/react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  Check,
  ChevronRight,
  Loader2,
  Pencil,
  Play,
  Trash2,
  X,
} from 'lucide-react';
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
import { webPrefs } from '@/hooks/use-local-storage';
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
 * A pairing's games on a day, from its row in Results: each one listed, a
 * live one opening its record. The owner fixes or deletes a typed one by
 * tapping it, and types the next game (saved as its own one-game result) or
 * scores it live. Stays open for several. Anyone else just reads it.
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
  const syncClient = useSyncClient();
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

  const [editing, setEditing] = useState<{
    key: string;
    draft: Draft;
    /** Asked to delete it: one more tap confirms. */
    isDeleting?: boolean;
  } | null>(null);
  const [next, setNext] = useState(NO_DRAFT);
  const [saving, setSaving] = useState<'next' | 'edit' | 'delete' | null>(null);
  const close = () => onOpenChange(false);
  // The dialog focuses its first button on opening; the next game's score
  // is what's typed here, so the cursor goes there (again after each save).
  const nextBox = useRef<HTMLInputElement>(null);
  const isEditing = !!editing;
  useEffect(() => {
    if (isEditing) return;
    const timer = setTimeout(() => nextBox.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [isEditing, items.length]);

  const nextCfg = typedResultConfig(newest.match.sport_preset, 1);
  const nextScore = scoreOf(next);
  const nextCheck = nextScore ? checkTypedResult([nextScore], nextCfg) : null;
  const preset = newest.match.sport_preset;
  // A game whose players aren't all the club's would sit apart from this
  // pairing, not join the list.
  const isAddable =
    isOwner &&
    isPresetId(preset) &&
    canTypeResult(nextCfg) &&
    hasClubPlayers(newest);

  const editItem = items.find((item) => keyOf(item) === editing?.key);
  const editCfg = editItem
    ? typedResultConfig(editItem.match.sport_preset, editItem.match.gamesToWin)
    : null;
  const editScore = editing ? scoreOf(editing.draft) : null;
  const editCheck =
    editItem && editCfg && editScore
      ? checkTypedResult(
          editItem.matchGames.map((game, index) =>
            index === editItem.index
              ? editItem.isFlipped
                ? flip(editScore)
                : editScore
              : game
          ),
          editCfg,
          { isStopAllowed: true }
        )
      : null;

  const isLiveOff = !!saving || !!next.a || !!next.b;

  const saveNext = async () => {
    if (!nextCheck?.ok || !isPresetId(preset) || !ownerId || saving) return;
    setSaving('next');
    try {
      await saveTypedResult({
        club,
        ownerId,
        format: { preset, bestOf: 1 },
        isDoubles: newest.match.is_doubles,
        names: currentNames(club, newest.match),
        slots: newest.match.slots,
        games: nextCheck.games,
        gamesWon: nextCheck.gamesWon,
        playedAt: isToday ? undefined : justAfter(playedAt(newest.match)),
      });
      setNext(NO_DRAFT);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.matches.ownedAll(ownerId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.clubs.latest(club.id),
      });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.clubs.matches(club.id),
      });
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't save the game"));
    } finally {
      setSaving(null);
    }
  };

  // A game is its match: deleting a typed best of 3's game deletes the
  // whole result, and the confirmation says so.
  const deleteEdited = async () => {
    if (!editItem || saving) return;
    const matchId = editItem.match.id;
    setSaving('delete');
    try {
      await syncClient.deleteMatch(matchId);
      forgetMatchPrefs(webPrefs, matchId);
      setEditing(null);
      toast.success(
        editItem.matchGames.length > 1 ? 'Result deleted' : 'Game deleted'
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.matches.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.clubs.all });
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't delete the game"));
    } finally {
      setSaving(null);
    }
  };

  const saveEdit = async () => {
    if (!editItem || !editCheck?.ok || saving) return;
    const matchId = editItem.match.id;
    setSaving('edit');
    try {
      await correctTypedResult(matchId, editCheck.games, editCheck.gamesWon);
      await queryClient.invalidateQueries({
        queryKey: [...queryKeys.matches.all, 'summaries'],
        predicate: (query) => query.queryKey.includes(matchId),
      });
      setEditing(null);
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
              disabled={!nextCheck?.ok || !!saving}
              onClick={() => void saveNext()}
            >
              {saving === 'next' && <Loader2 className="animate-spin" />}
              Save game
            </Button>
          )}
        </>
      }
    >
      <ScoreHead a={sideA} b={sideB} />
      <ul className="flex flex-col divide-y divide-border">
        {items.map((item, n) =>
          editing && keyOf(item) === editing.key ? (
            <li key={keyOf(item)} className="flex flex-col">
              <div className={cn(SCORE_ROW, 'rounded-xl bg-muted/50 px-1')}>
                <GameLabel n={n + 1} isCurrent />
                <ScoreInputs
                  n={n + 1}
                  names={names}
                  draft={editing.draft}
                  max={editCfg?.cap ?? 99}
                  isBad={isBadDraft(editing.draft, editCfg)}
                  autoFocus
                  onChange={(draft) => setEditing({ ...editing, draft })}
                  onEnter={() => void saveEdit()}
                />
                <span className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Cancel"
                    disabled={!!saving}
                    onClick={() => setEditing(null)}
                  >
                    <X />
                  </Button>
                  <Button
                    size="icon-sm"
                    aria-label="Save score"
                    disabled={!editCheck?.ok || !!saving}
                    onClick={() => void saveEdit()}
                  >
                    {saving === 'edit' ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Check />
                    )}
                  </Button>
                </span>
              </div>
              <Problem
                reason={editCheck && !editCheck.ok ? editCheck.reason : null}
              />
              <div className="flex items-center gap-2 px-1 pb-2">
                {editing.isDeleting ? (
                  <>
                    <span className="text-xs text-fg-muted">
                      {item.matchGames.length > 1
                        ? `Delete its whole result (${item.matchGames.length} games)?`
                        : 'Delete this game?'}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!!saving}
                      onClick={() =>
                        setEditing({ ...editing, isDeleting: false })
                      }
                    >
                      Keep
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={!!saving}
                      onClick={() => void deleteEdited()}
                    >
                      {saving === 'delete' && (
                        <Loader2 className="animate-spin" />
                      )}
                      Delete
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    disabled={!!saving}
                    onClick={() => setEditing({ ...editing, isDeleting: true })}
                  >
                    <Trash2 />
                    {item.matchGames.length > 1
                      ? 'Delete result'
                      : 'Delete game'}
                  </Button>
                )}
              </div>
            </li>
          ) : (
            <li key={keyOf(item)}>
              {item.isTyped && isOwner ? (
                <button
                  type="button"
                  aria-label={`Fix game ${n + 1}, ${item.score.a}–${item.score.b}`}
                  disabled={!!saving}
                  onClick={() =>
                    setEditing({
                      key: keyOf(item),
                      draft: {
                        a: String(item.score.a),
                        b: String(item.score.b),
                      },
                    })
                  }
                  className={cn(
                    SCORE_ROW,
                    'w-full rounded-xl px-1 text-left transition hover:bg-muted'
                  )}
                >
                  <GameLabel n={n + 1} />
                  <ScoreFigures a={item.score.a} b={item.score.b} />
                  <Pencil className="size-4 justify-self-end text-fg-subtle" />
                </button>
              ) : !item.isTyped ? (
                // Scored live: its record, rally by rally.
                <Link
                  to="/m/$id"
                  params={{ id: item.match.id }}
                  state={{ fromClub: club.id }}
                  aria-label={`Game ${n + 1}, ${item.score.a}–${item.score.b}, scored live: open its record`}
                  className={cn(
                    SCORE_ROW,
                    'rounded-xl px-1 transition hover:bg-muted'
                  )}
                >
                  <GameLabel n={n + 1} />
                  <ScoreFigures a={item.score.a} b={item.score.b} />
                  <span className="flex items-center justify-end gap-0.5 text-xs text-fg-muted">
                    live
                    <ChevronRight className="size-3.5" />
                  </span>
                </Link>
              ) : (
                <div className={cn(SCORE_ROW, 'px-1')}>
                  <GameLabel n={n + 1} />
                  <ScoreFigures a={item.score.a} b={item.score.b} />
                  <span />
                </div>
              )}
            </li>
          )
        )}
        {isAddable && (
          <li className="flex flex-col">
            <div className={cn(SCORE_ROW, 'px-1')}>
              <GameLabel n={items.length + 1} isCurrent />
              <ScoreInputs
                // A new box each game, so the cursor starts in it again.
                key={items.length}
                n={items.length + 1}
                names={names}
                draft={next}
                max={nextCfg.cap ?? 99}
                isBad={isBadDraft(next, nextCfg)}
                firstRef={nextBox}
                onChange={setNext}
                onEnter={() => void saveNext()}
              />
              {/* Or play it on the court: the same four, and the game joins
                  this row when it ends. Today's only: it's played now. */}
              {isToday ? (
                <Button
                  variant="outline"
                  size="sm"
                  // Not mid-save, nor over a score typed here: it would be
                  // left behind.
                  disabled={isLiveOff}
                  aria-label={`Score game ${items.length + 1} live`}
                  className="justify-self-end px-2.5"
                  render={
                    isLiveOff ? undefined : (
                      <Link to="/new" search={{ rematch: newest.match.id }} />
                    )
                  }
                >
                  <Play />
                  Live
                </Button>
              ) : (
                <span />
              )}
            </div>
            <Problem
              reason={nextCheck && !nextCheck.ok ? nextCheck.reason : null}
            />
          </li>
        )}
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
