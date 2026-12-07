import { zodResolver } from '@hookform/resolvers/zod';
import type { MatchMeta } from '@sb/sync';
import { useMatchRow } from '@sb/sync/react';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { FormField } from '@/features/auth/form-field';
import { useRecentPlayers } from '@/hooks/use-recent-players';
import { joinNames } from '@/lib/partner-swap';
import { namesInPlay } from '@/lib/recent-players';
import { DeleteMatchDialog } from './delete-match-dialog';
import { SectionLabel } from './section-label';

const settingsSchema = z.object({
  teamA: z.string(),
  teamB: z.string(),
  a1: z.string(),
  a2: z.string(),
  b1: z.string(),
  b2: z.string(),
  eventName: z.string(),
  round: z.string(),
  category: z.string(),
  courtLabel: z.string(),
});
type SettingsValues = z.infer<typeof settingsSchema>;

const fromMeta = (meta: MatchMeta): SettingsValues => ({
  teamA: meta.teamNames.a,
  teamB: meta.teamNames.b,
  ...meta.players,
  eventName: meta.eventName,
  round: meta.round,
  category: meta.category,
  courtLabel: meta.courtLabel,
});

// Doubles edits the four players and rebuilds the joined team names from
// them (one separator for every writer); singles edits the names directly.
const toMeta = (v: SettingsValues, isDoubles: boolean): Partial<MatchMeta> => ({
  teamNames: isDoubles
    ? { a: joinNames(v.a1, v.a2), b: joinNames(v.b1, v.b2) }
    : { a: v.teamA, b: v.teamB },
  players: isDoubles
    ? { a1: v.a1, a2: v.a2, b1: v.b1, b2: v.b2 }
    : { a1: v.teamA, a2: '', b1: v.teamB, b2: '' },
  eventName: v.eventName,
  round: v.round,
  category: v.category,
  courtLabel: v.courtLabel,
});

/**
 * Names and tournament details after creation. Edits are a draft committed on
 * Save, so a realtime echo can't re-render an input mid-typing. Format lives
 * in control's FormatSheet; singles/doubles can't change after creation.
 */
export function SettingsSheet({
  matchId,
  open,
  onOpenChange,
  onDeleted,
}: {
  matchId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90svh] max-w-2xl overflow-y-auto rounded-t-2xl px-4 pb-[max(2rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="px-0 pt-4 pb-4">
          <SheetTitle className="text-lg">Match settings</SheetTitle>
          <SheetDescription className="text-xs">
            Changes apply when you tap Save · synced live to every device.
          </SheetDescription>
        </SheetHeader>
        {open && (
          <SettingsForm
            matchId={matchId}
            onDone={() => onOpenChange(false)}
            onDeleted={onDeleted}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function SettingsForm({
  matchId,
  onDone,
  onDeleted,
}: {
  matchId: string;
  onDone: () => void;
  onDeleted: () => void;
}) {
  const { meta, updateMeta } = useMatchRow(matchId);
  const { remember } = useRecentPlayers();
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const { isDoubles } = meta;
  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: fromMeta(meta),
  });
  const field = (
    name: keyof SettingsValues,
    label: string,
    placeholder: string
  ) => (
    <FormField
      id={`settings-${name}`}
      label={label}
      placeholder={placeholder}
      className="h-11"
      {...form.register(name)}
    />
  );

  const save = form.handleSubmit((values) => {
    // Remembered on Save, so a typo corrected here is offered corrected.
    remember(
      namesInPlay(
        isDoubles,
        [values.a1, values.a2, values.b1, values.b2],
        [values.teamA, values.teamB]
      )
    );
    updateMeta(toMeta(values, isDoubles)).catch((error: unknown) => {
      console.warn('[settings] save', error);
      toast.error("Couldn't save the match settings");
    });
    onDone();
  });

  return (
    <form noValidate onSubmit={save} className="space-y-5">
      <section className="space-y-3">
        <SectionLabel>Names</SectionLabel>
        {isDoubles ? (
          <div className="grid grid-cols-2 gap-x-2 gap-y-3">
            {field('a1', 'Team A', 'Player 1')}
            {field('a2', 'Team A partner', 'Player 2')}
            {field('b1', 'Team B', 'Player 3')}
            {field('b2', 'Team B partner', 'Player 4')}
          </div>
        ) : (
          <>
            {field('teamA', 'Team A', 'Player 1')}
            {field('teamB', 'Team B', 'Player 2')}
          </>
        )}
      </section>
      <section className="space-y-3">
        <SectionLabel>Tournament</SectionLabel>
        {field('eventName', 'Event', 'e.g. Club Championship')}
        <div className="grid grid-cols-2 gap-2">
          {field('round', 'Round', 'Quarterfinal')}
          {field('category', 'Category', 'Mixed Doubles')}
        </div>
        {field('courtLabel', 'Court', 'Court 1')}
      </section>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </div>
      <section className="border-t pt-4">
        <SectionLabel>Danger zone</SectionLabel>
        <Button
          type="button"
          variant="destructive"
          className="w-full"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 />
          Delete match
        </Button>
        <DeleteMatchDialog
          matchId={matchId}
          matchLabel={
            [meta.teamNames.a, meta.teamNames.b].every(Boolean)
              ? `${meta.teamNames.a} vs ${meta.teamNames.b}`
              : undefined
          }
          open={isDeleteOpen}
          onOpenChange={setDeleteOpen}
          onDeleted={onDeleted}
        />
      </section>
    </form>
  );
}
