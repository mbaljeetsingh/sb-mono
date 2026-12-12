import {
  canTypeResult,
  checkTypedResult,
  finalGameWinner,
  type GameScore,
  getPreset,
  type RacquetConfig,
  typedResultConfig,
} from '@sb/engine';
import { isPresetId, sportLabel } from '@sb/sync';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, Pencil, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import {
  type Club,
  type ClubMatch,
  correctTypedResult,
  saveTypedResult,
} from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { isFlippedFrom, type PairingGroup } from '@/lib/club-results';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import type { ResultEntry } from './pairing-row';
import { playedAt, teamName } from './result-row';

type Draft = { a: string; b: string };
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

/** Every row the same height, a score or its boxes, so tapping one to fix
 *  it doesn't move the list. */
const ROW = 'flex min-h-14 items-center gap-3';

const flip = (s: GameScore): GameScore => ({ a: s.b, b: s.a });

const gamesToWinOf = (match: ClubMatch) => {
  const config = match.config;
  const value =
    config && typeof config === 'object' && !Array.isArray(config)
      ? config.gamesToWin
      : undefined;
  return typeof value === 'number'
    ? value
    : getPreset(match.sport_preset).config.gamesToWin;
};

/** Both boxes filled: the game as numbers. */
const scoreOf = (draft: Draft): GameScore | null =>
  draft.a && draft.b ? { a: Number(draft.a), b: Number(draft.b) } : null;

/**
 * A pairing's games on a day, from Add game or a result's Edit score: each
 * one listed, a typed one fixed by tapping it, and (today) the next game's
 * score, saved as its own one-game result. Stays open for several.
 */
export function PairingGamesDialog({
  club,
  ownerId,
  group,
  isToday,
  editMatchId,
  open,
  onOpenChange,
}: {
  club: Club;
  ownerId: string;
  group: PairingGroup<ResultEntry>;
  /** Today's: a game added now is played now. An earlier day's gets that
   *  day, just after its last game, so it joins the same row. */
  isToday: boolean;
  /** Opened from this result's Edit score: its score starts open. */
  editMatchId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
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
  const keyOf = (item: Pick<GameItem, 'match' | 'index'>) =>
    `${item.match.id}:${item.index}`;

  const [editing, setEditing] = useState<{ key: string; draft: Draft } | null>(
    () => {
      const item = items.findLast((i) => i.match.id === editMatchId);
      return item
        ? {
            key: keyOf(item),
            draft: { a: String(item.score.a), b: String(item.score.b) },
          }
        : null;
    }
  );
  const [next, setNext] = useState(NO_DRAFT);
  const [saving, setSaving] = useState<'next' | 'edit' | null>(null);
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
  const isAddable = isPresetId(preset) && canTypeResult(nextCfg);

  const editItem = items.find((item) => keyOf(item) === editing?.key);
  const editCfg = editItem
    ? typedResultConfig(
        editItem.match.sport_preset,
        gamesToWinOf(editItem.match)
      )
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

  const saveNext = async () => {
    if (!nextCheck?.ok || !isPresetId(preset) || saving) return;
    setSaving('next');
    try {
      await saveTypedResult({
        club,
        ownerId,
        format: { preset, bestOf: 1 },
        isDoubles: newest.match.is_doubles,
        names: newest.match.players,
        slots: newest.match.slots,
        games: nextCheck.games,
        gamesWon: nextCheck.gamesWon,
        playedAt: isToday
          ? undefined
          : new Date(Date.parse(playedAt(newest.match)) + 1000).toISOString(),
      });
      setNext(NO_DRAFT);
      await queryClient.invalidateQueries({
        queryKey: queryKeys.clubs.matches(club.id),
      });
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't save the game"));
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
      title={`${teamName(newest.match, 'A')} v ${teamName(newest.match, 'B')}`}
      description={`${group.day} · ${sportLabel(newest.sport)}`}
      className="sm:max-w-md"
      bodyClassName="flex max-h-[60dvh] flex-col overflow-y-auto px-1"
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
      <ul className="flex flex-col divide-y divide-border">
        {items.map((item, n) =>
          editing && keyOf(item) === editing.key ? (
            <li key={keyOf(item)} className="flex flex-col">
              <div className={cn(ROW, 'px-1')}>
                <GameLabel n={n + 1} isCurrent />
                <ScoreBoxes
                  n={n + 1}
                  draft={editing.draft}
                  cfg={editCfg}
                  autoFocus
                  onChange={(draft) => setEditing({ ...editing, draft })}
                  onEnter={() => void saveEdit()}
                />
                <span className="ml-auto flex gap-1">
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
            </li>
          ) : (
            <li key={keyOf(item)}>
              {item.isTyped ? (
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
                    ROW,
                    'w-full rounded-xl px-1 text-left transition hover:bg-muted'
                  )}
                >
                  <GameLabel n={n + 1} />
                  <Score score={item.score} />
                  <Pencil className="ml-auto size-4 text-fg-subtle" />
                </button>
              ) : (
                <div className={cn(ROW, 'px-1')}>
                  <GameLabel n={n + 1} />
                  <Score score={item.score} />
                  <span className="text-xs text-fg-muted">scored live</span>
                </div>
              )}
            </li>
          )
        )}
        {isAddable && (
          <li className="flex flex-col">
            <div className={cn(ROW, 'px-1')}>
              <GameLabel n={items.length + 1} isCurrent />
              <ScoreBoxes
                // A new box each game, so the cursor starts in it again.
                key={items.length}
                n={items.length + 1}
                draft={next}
                cfg={nextCfg}
                firstRef={nextBox}
                onChange={setNext}
                onEnter={() => void saveNext()}
              />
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

function GameLabel({ n, isCurrent }: { n: number; isCurrent?: boolean }) {
  return (
    <span
      className={cn(
        'w-16 shrink-0 text-sm',
        isCurrent ? 'font-semibold' : 'text-fg-muted'
      )}
    >
      Game {n}
    </span>
  );
}

/** A game's score, the winner's points in green. */
function Score({ score }: { score: GameScore }) {
  const won = (side: 'a' | 'b') =>
    score[side] > score[side === 'a' ? 'b' : 'a'] && 'text-success';
  return (
    <span className="rounded-full bg-muted px-3 py-1 font-mono text-sm font-semibold">
      <span className={cn(won('a'))}>{score.a}</span>–
      <span className={cn(won('b'))}>{score.b}</span>
    </span>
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

/** The two sides' points; Enter saves. */
function ScoreBoxes({
  n,
  draft,
  cfg,
  autoFocus,
  firstRef,
  onChange,
  onEnter,
}: {
  n: number;
  draft: Draft;
  cfg: RacquetConfig | null;
  autoFocus?: boolean;
  firstRef?: React.Ref<HTMLInputElement>;
  onChange: (draft: Draft) => void;
  onEnter: () => void;
}) {
  // No game goes past the cap (30 in badminton's 21); without one, two digits.
  const max = cfg?.cap ?? 99;
  const score = scoreOf(draft);
  const isBad = !!score && !!cfg && !finalGameWinner(score, cfg);
  const box = (side: 'a' | 'b') => (
    <Input
      inputMode="numeric"
      pattern="[0-9]*"
      enterKeyHint="done"
      ref={side === 'a' ? firstRef : undefined}
      autoFocus={autoFocus && side === 'a'}
      aria-label={`Game ${n}, side ${side.toUpperCase()}`}
      placeholder={side.toUpperCase()}
      value={draft[side]}
      aria-invalid={isBad || undefined}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, '').slice(0, 2);
        if (digits && Number(digits) > max) return;
        onChange({ ...draft, [side]: digits });
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onEnter();
      }}
      className="h-10 w-16 text-center font-mono text-base"
    />
  );
  return (
    <span className="flex items-center gap-2">
      {box('a')}
      <span className="text-fg-muted">–</span>
      {box('b')}
    </span>
  );
}
