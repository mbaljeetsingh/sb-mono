import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { ClubLink } from '@/data/club-members';
import {
  activePlayerNamed,
  type ClubPlayer,
  PLAYER_NAME_MAX,
} from '@/lib/club-players';

/**
 * Joining with a name that isn't on the list yet. Starts from the account's
 * name; a name already in the club points back to it, so one person's games
 * stay under one name.
 */
export function JoinNewName({
  name,
  players,
  byPlayer,
  onNameChange,
  onPickExisting,
}: {
  name: string;
  players: readonly ClubPlayer[];
  byPlayer: ReadonlyMap<string, ClubLink>;
  onNameChange: (name: string) => void;
  onPickExisting: (playerId: string) => void;
}) {
  const existing = name.trim() ? activePlayerNamed(players, name) : undefined;
  const link = existing && byPlayer.get(existing.id);
  return (
    <div className="flex flex-col gap-3">
      <Field>
        <FieldLabel htmlFor="join-new-name">Your name in the club</FieldLabel>
        <Input
          id="join-new-name"
          value={name}
          maxLength={PLAYER_NAME_MAX}
          placeholder="Your name"
          autoComplete="name"
          onChange={(event) => onNameChange(event.target.value)}
        />
        <FieldDescription>
          Everyone with the club's link sees it on the table and results.
        </FieldDescription>
      </Field>
      {existing && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-sm">
          <span>
            {link?.isMe
              ? `${existing.name} is your name already.`
              : link
                ? `${existing.name} is on the list and linked to someone else. Ask the club's owner to unlink it.`
                : `There's already a ${existing.name} in the club. Is that you?`}
          </span>
          {!link && (
            <Button
              size="sm"
              variant="secondary"
              className="shrink-0"
              onClick={() => onPickExisting(existing.id)}
            >
              That's me
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
