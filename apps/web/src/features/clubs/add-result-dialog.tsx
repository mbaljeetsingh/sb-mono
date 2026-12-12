import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import {
  type Club,
  type ClubMatch,
  clubSlotsFor,
  saveTypedResult,
} from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { FormatChoices } from '@/features/new-match/format-choices';
import { SportMenu } from '@/features/new-match/sport-menu';
import { errorMessage } from '@/lib/errors';
import { PlayerSelect } from './player-select';
import { useAddClubPlayer } from './use-add-club-player';
import { type AddResult, useAddResult } from './use-add-result';

/** A game played without a scorer: who played, and the final score of
 *  each game. Saved as a finished match in the club. */
export function AddResultDialog({
  club,
  matches,
  ownerId,
  from,
  open,
  onOpenChange,
}: {
  club: Club;
  /** The club's matches: who played most recently comes first. */
  matches: readonly ClubMatch[];
  ownerId: string;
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
    try {
      // A typed name the club doesn't have joins it here.
      const { club: saved, slots } = await clubSlotsFor(
        club,
        form.isDoubles,
        form.names()
      );
      // The club's spelling of each name, not the one typed.
      const nameOf = new Map(saved.players.map((p) => [p.id, p.name]));
      const names = { ...form.names() };
      for (const slot of form.slots) {
        const id = slots[slot];
        names[slot] = (id && nameOf.get(id)) || names[slot];
      }
      // One result per game, in the order typed.
      for (const result of results) {
        await saveTypedResult({
          club: saved,
          ownerId,
          format: form.format,
          isDoubles: form.isDoubles,
          names,
          slots,
          games: result.games,
          gamesWon: result.gamesWon,
        });
      }
      void queryClient.invalidateQueries({
        queryKey: queryKeys.clubs.matches(club.id),
      });
      if (saved !== club) {
        queryClient.setQueryData(queryKeys.clubs.detail(club.id), saved);
        void queryClient.invalidateQueries({ queryKey: queryKeys.clubs.all });
      }
      toast.success(
        results.length > 1 ? `${results.length} games saved` : 'Game saved'
      );
      close();
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't save the result"));
    } finally {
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
      bodyClassName="flex max-h-[60dvh] flex-col gap-5 overflow-y-auto px-1"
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
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold text-fg-muted">
        Score, a row per game
      </span>
      {form.games.map((game, index) => (
        <div
          key={index}
          className="grid grid-cols-[4.5rem_1fr_1fr] items-center gap-3"
        >
          <span className="text-sm text-fg-muted">Game {index + 1}</span>
          {(['a', 'b'] as const).map((side) => (
            <Input
              key={side}
              inputMode="numeric"
              pattern="[0-9]*"
              aria-label={`Game ${index + 1}, side ${side.toUpperCase()}`}
              placeholder={side.toUpperCase()}
              value={game[side]}
              aria-invalid={form.isGameBad(index) || undefined}
              onChange={(event) =>
                form.setGame(index, side, event.target.value)
              }
              className="h-10 text-center font-mono text-base"
            />
          ))}
        </div>
      ))}
    </div>
  );
}
