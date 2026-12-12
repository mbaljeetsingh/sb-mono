import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { UserAvatar } from '@/components/user-avatar';
import type { ClubLink } from '@/data/club-members';
import { toast } from '@/components/ui/toast';
import { type Club, updateClub } from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import {
  activePlayers,
  addPlayers,
  CLUB_NAME_MAX,
  cleanPlayerName,
  type ClubPlayer,
  PLAYER_NAME_MAX,
  parseNameList,
  removePlayer,
  renamePlayer,
} from '@/lib/club-players';
import { errorMessage } from '@/lib/errors';
import { DeleteClubDialog } from './delete-club-dialog';
import { SportsField } from './sports-field';

/**
 * The owner's edits: the club's name and sports, renaming or removing players (a
 * removed player keeps their name in past results) and adding names.
 * Mount it only while open, so it starts from the club as saved.
 */
export function EditClubDialog({
  club,
  links,
  onOpenChange,
}: {
  club: Club;
  /** Names linked to accounts: removing one unlinks it. */
  links: ReadonlyMap<string, ClubLink>;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  // The club as opened: a save checks nobody changed it since, even after a
  // refetch brings the newer row in.
  const [base] = useState(club);
  const [name, setName] = useState(club.name);
  const [sports, setSports] = useState(club.sports);
  const [players, setPlayers] = useState<ClubPlayer[]>(club.players);
  const [pasted, setPasted] = useState('');
  // Names being typed, by player id; settled into `players` on blur.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const added = parseNameList(pasted);

  const settleName = (player: ClubPlayer) => {
    const draft = drafts[player.id];
    if (draft === undefined) return;
    setDrafts(({ [player.id]: _settled, ...rest }) => rest);
    const name = cleanPlayerName(draft);
    if (name === player.name) return;
    const next = renamePlayer(players, player.id, name);
    if (next.find((p) => p.id === player.id)?.name !== name) {
      toast.error(
        name ? `${name} is already in the club` : 'A player needs a name'
      );
      return;
    }
    setPlayers(next);
  };

  const save = async () => {
    setIsSaving(true);
    try {
      const saved = await updateClub(
        club.id,
        { name, sports, players: addPlayers(players, added) },
        base
      );
      queryClient.setQueryData(queryKeys.clubs.detail(club.id), saved);
      void queryClient.invalidateQueries({ queryKey: queryKeys.clubs.all });
      toast.success('Club saved');
      onOpenChange(false);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't save the club"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(next) => !isSaving && onOpenChange(next)}
      dismissible={!isSaving}
      title="Edit club"
      className="sm:max-w-md"
      // The scroll area reaches the dialog's edge, its scrollbar with it.
      bodyClassName="-mx-6 flex max-h-[60dvh] flex-col gap-5 overflow-y-auto px-6"
      footer={
        <>
          <Button
            variant="ghost"
            className="text-destructive sm:mr-auto"
            disabled={isSaving}
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 />
            Delete
          </Button>
          <Button
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            disabled={!name.trim() || isSaving}
            onClick={() => void save()}
          >
            {isSaving && <Loader2 className="animate-spin" />}
            Save
          </Button>
        </>
      }
    >
      <Field>
        <FieldLabel htmlFor="edit-club-name">Club name</FieldLabel>
        <Input
          id="edit-club-name"
          value={name}
          maxLength={CLUB_NAME_MAX}
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <SportsField value={sports} onChange={setSports} />
      <Field>
        <FieldLabel>Players</FieldLabel>
        <ul className="flex flex-col gap-1.5">
          {activePlayers(players).map((player) => (
            <li key={player.id} className="flex items-center gap-1.5">
              {links.has(player.id) && (
                <UserAvatar
                  name={links.get(player.id)?.displayName ?? null}
                  src={links.get(player.id)?.avatarUrl ?? null}
                  size="sm"
                  className="shrink-0"
                />
              )}
              <Input
                aria-label={`Rename ${player.name}`}
                value={drafts[player.id] ?? player.name}
                maxLength={PLAYER_NAME_MAX}
                className="h-9"
                onChange={(event) =>
                  setDrafts((current) => ({
                    ...current,
                    [player.id]: event.target.value,
                  }))
                }
                onBlur={() => settleName(player)}
              />
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${player.name}`}
                onClick={() =>
                  setPlayers((current) => removePlayer(current, player.id))
                }
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
        <FieldDescription>
          Removing a player keeps their name on past results. A linked player
          (with a photo) is unlinked too: the club leaves their list.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="edit-club-add">Add players</FieldLabel>
        <Textarea
          id="edit-club-add"
          rows={4}
          value={pasted}
          placeholder={
            'Paste the names from WhatsApp, one per line\nRaj\nAmit\nSimran'
          }
          onChange={(event) => setPasted(event.target.value)}
        />
        <FieldDescription>
          {added.length
            ? `${added.length} ${added.length === 1 ? 'name' : 'names'}`
            : 'Numbers and bullets are dropped.'}
        </FieldDescription>
      </Field>
      <DeleteClubDialog
        club={club}
        open={isDeleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </ResponsiveDialog>
  );
}
