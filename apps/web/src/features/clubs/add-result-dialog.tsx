import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import {
  type Club,
  type ClubMatch,
  clubSlotsOrLater,
  saveTypedResult,
} from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { FormatChoices } from '@/features/new-match/format-choices';
import { SportMenu } from '@/features/new-match/sport-menu';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import {
  GameLabel,
  SCORE_ROW,
  ScoreHead,
  ScoreInputs,
} from './game-score-table';
import { PlayerSelect } from './player-select';
import { useAddClubPlayer } from './use-add-club-player';
import { type AddResult, useAddResult } from './use-add-result';

/** A game played without a scorer: who played, and the final score of
 *  each game. Saved as a finished match in the club. */
export function AddResultDialog({
  club,
  matches,
  accountId,
  from,
  open,
  onOpenChange,
}: {
  club: Club;
  /** The club's matches: who played most recently comes first. */
  matches: readonly ClubMatch[];
  /** The signed-in account (the club's owner or an admin): it sends the
   *  result, and the server saves it under the club's owner. */
  accountId: string;
  /** The match whose players and format it starts with. Opened again, the
   *  dialog is remounted (keyed), so it starts from the new one. */
  from: ClubMatch | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const form = useAddResult(club, matches, from);
  const addClubPlayer = useAddClubPlayer(club);
  const [isSaving, setIsSaving] = useState(false);
  const close = () => onOpenChange(false);

  const save = async () => {
    const results = form.results;
    if (!results) return;
    setIsSaving(true);
    let savedCount = 0;
    let hasQueued = false;
    let hasNewNames = false;
    try {
      // A typed name the club doesn't have joins it here, or with the
      // result when the server can't be reached.
      const { club: saved, slots } = await clubSlotsOrLater(
        club,
        form.isDoubles,
        form.names()
      );
      if (saved !== club) {
        hasNewNames = true;
        queryClient.setQueryData(queryKeys.clubs.detail(club.id), saved);
      }
      // The club's spelling of each name, not the one typed.
      const nameOf = new Map(saved.players.map((p) => [p.id, p.name]));
      const names = { ...form.names() };
      for (const slot of form.slots) {
        const id = slots[slot];
        names[slot] = (id && nameOf.get(id)) || names[slot];
      }
      // One result per game, in the order typed. A saved game leaves the
      // form, so a retry after a failure doesn't save it twice.
      for (const result of results) {
        const outcome = await saveTypedResult({
          club: saved,
          accountId,
          format: form.format,
          isDoubles: form.isDoubles,
          names,
          slots,
          games: result.games,
          gamesWon: result.gamesWon,
        });
        if (outcome === 'queued') hasQueued = true;
        savedCount += 1;
        form.dropGames(1);
      }
      toast.success(
        results.length > 1 ? `${results.length} games saved` : 'Game saved',
        hasQueued
          ? {
              description:
                "On this device. It goes online when you're back online.",
            }
          : undefined
      );
      close();
    } catch (error: unknown) {
      const message = errorMessage(error, "Couldn't save the result");
      toast.error(
        savedCount
          ? `Saved ${savedCount} of ${results.length} games. ${message}`
          : message
      );
    } finally {
      // The club's list, its latest players and History see what was saved.
      if (hasNewNames) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.clubs.all });
      } else if (savedCount) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.clubs.matches(club.id),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.clubs.latest(club.id),
        });
      }
      if (savedCount) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.matches.ownedAll(accountId),
        });
        // One saved without a connection shows from this device meanwhile.
        void queryClient.invalidateQueries({
          queryKey: queryKeys.device.queuedMatches(),
        });
      }
      setIsSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (isSaving) return;
        if (next) onOpenChange(true);
        else close();
      }}
      dismissible={!isSaving}
      title="Add result"
      description="Who played, and each game's score."
      className="sm:max-w-md"
      // The scroll area reaches the dialog's edge, its scrollbar with it.
      bodyClassName="-mx-6 flex max-h-[60dvh] flex-col gap-5 overflow-y-auto px-6"
      footer={
        <>
          <Button variant="outline" disabled={isSaving} onClick={close}>
            Cancel
          </Button>
          <Button
            disabled={!form.results || isSaving}
            onClick={() => void save()}
          >
            {isSaving && <Loader2 className="animate-spin" />}
            {form.results && form.results.length > 1
              ? `Save ${form.results.length} games`
              : 'Save'}
          </Button>
        </>
      }
    >
      {form.sports.length > 1 && (
        // A wrapper, so the pill keeps its own width as on setup.
        <div>
          <SportMenu
            value={form.sport}
            options={form.sports}
            onChange={form.setSport}
          />
        </div>
      )}
      <FormatChoices
        sport={form.sport}
        isDoubles={form.isDoubles}
        onDoubles={form.setDoubles}
        preset={form.format.preset}
        bestOf={form.format.bestOf}
        hasBestOf={false}
        orientation="horizontal"
        onChange={form.setFormat}
      />
      <Players form={form} onNewName={addClubPlayer} />
      <Scores form={form} />
      {form.problem && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {form.problem}
        </p>
      )}
    </ResponsiveDialog>
  );
}

function Players({
  form,
  onNewName,
}: {
  form: AddResult;
  /** A name typed in, which joins the club. */
  onNewName: (name: string) => void;
}) {
  const side = (label: string, slots: typeof form.slots) => (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-xs font-semibold text-fg-muted">{label}</span>
      {slots.map((slot) => (
        <PlayerSelect
          key={slot}
          label={form.isDoubles ? `Player ${slot[1]}` : 'Player'}
          names={form.clubNames}
          exclude={form.pickedBesides(slot)}
          value={form.picks[slot]}
          onChange={(name) => {
            form.pick(slot, name);
            if (name) onNewName(name);
          }}
        />
      ))}
    </div>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3">
        {side(
          'Side A',
          form.slots.filter((s) => s.startsWith('a'))
        )}
        {side(
          'Side B',
          form.slots.filter((s) => s.startsWith('b'))
        )}
      </div>
      {form.hasPicks && (
        <Button
          variant="link"
          size="sm"
          className="h-auto self-start p-0 text-xs"
          onClick={form.clearPlayers}
        >
          Clear players
        </Button>
      )}
    </div>
  );
}

function Scores({ form }: { form: AddResult }) {
  // The sides as picked so far; a side with nobody yet keeps its letter.
  const side = (letter: 'a' | 'b') => {
    const picked = form.slots
      .filter((s) => s.startsWith(letter))
      .map((s) => form.picks[s])
      .filter(Boolean);
    return picked.length ? picked : [`Side ${letter.toUpperCase()}`];
  };
  const a = side('a');
  const b = side('b');
  const names = { a: a.join(' / '), b: b.join(' / ') };
  return (
    <div className="flex flex-col">
      <ScoreHead a={a} b={b} />
      <ul className="flex flex-col divide-y divide-border">
        {form.games.map((game, index) => (
          <li key={index} className={cn(SCORE_ROW, 'px-1')}>
            <GameLabel
              n={index + 1}
              isCurrent={index === form.games.length - 1}
            />
            <ScoreInputs
              n={index + 1}
              names={names}
              draft={game}
              max={form.maxPoints}
              isBad={form.isGameBad(index)}
              onChange={(draft) => {
                if (draft.a !== game.a) form.setGame(index, 'a', draft.a);
                if (draft.b !== game.b) form.setGame(index, 'b', draft.b);
              }}
            />
            <span />
          </li>
        ))}
      </ul>
    </div>
  );
}
