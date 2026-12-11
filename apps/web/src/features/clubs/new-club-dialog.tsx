import type { SportId } from '@sb/sync';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import { createClub } from '@/data/clubs';
import { queryKeys } from '@/data/query-keys';
import { CLUB_NAME_MAX, parseNameList } from '@/lib/club-players';
import { errorMessage } from '@/lib/errors';
import { SportsField } from './sports-field';

/** Name, sports and the players pasted from the group, then the new club. */
export function NewClubDialog({
  ownerId,
  open,
  onOpenChange,
}: {
  ownerId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [sports, setSports] = useState<SportId[]>(['badminton']);
  const [pasted, setPasted] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const names = parseNameList(pasted);

  const create = async () => {
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      const club = await createClub({ ownerId, name, sports, names });
      void queryClient.invalidateQueries({ queryKey: queryKeys.clubs.all });
      onOpenChange(false);
      setName('');
      setPasted('');
      await navigate({ to: '/c/$id', params: { id: club.id } });
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't create the club"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !isSaving && onOpenChange(next)}
      dismissible={!isSaving}
      title="New club"
      description="For the group you play with. You can add names later too."
      className="sm:max-w-md"
      footer={
        <>
          <Button
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            disabled={!name.trim() || isSaving}
            onClick={() => void create()}
          >
            {isSaving && <Loader2 className="animate-spin" />}
            Create club
          </Button>
        </>
      }
    >
      <Field>
        <FieldLabel htmlFor="club-name">Club name</FieldLabel>
        <Input
          id="club-name"
          value={name}
          maxLength={CLUB_NAME_MAX}
          placeholder="Riverside Sports Club"
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <SportsField value={sports} onChange={setSports} />
      <Field>
        <FieldLabel htmlFor="club-names">Players</FieldLabel>
        <Textarea
          id="club-names"
          value={pasted}
          rows={5}
          placeholder={
            'Paste the names from WhatsApp, one per line\nRaj\nAmit\nSimran'
          }
          onChange={(event) => setPasted(event.target.value)}
        />
        <FieldDescription>
          {names.length
            ? `${names.length} ${names.length === 1 ? 'name' : 'names'}`
            : 'Optional. Numbers and bullets are dropped.'}
        </FieldDescription>
      </Field>
    </ResponsiveDialog>
  );
}
