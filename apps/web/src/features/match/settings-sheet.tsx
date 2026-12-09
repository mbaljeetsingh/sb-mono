import { zodResolver } from '@hookform/resolvers/zod';
import {
  type MetaDraft,
  metaDraft,
  metaFromDraft,
  namesInPlay,
} from '@sb/sync';
import { useMatchRow } from '@sb/sync/react';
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
import { SectionLabel } from './section-label';

const settingsSchema: z.ZodType<MetaDraft> = z.object({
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

/**
 * Names and tournament details after creation. Edits are a draft committed on
 * Save, so a realtime echo can't re-render an input mid-typing. The format
 * has its own sheet; singles/doubles can't change after creation. Delete is
 * its own row in the match sheet.
 */
export function SettingsSheet({
  matchId,
  open,
  onOpenChange,
}: {
  matchId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90svh] max-w-2xl overflow-y-auto rounded-t-2xl px-4 pb-[max(2rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="px-0 pt-4 pb-4">
          <SheetTitle className="text-lg">Players and event</SheetTitle>
          <SheetDescription className="text-xs">
            Changes apply when you tap Save · synced live to every device.
          </SheetDescription>
        </SheetHeader>
        {open && (
          <SettingsForm matchId={matchId} onDone={() => onOpenChange(false)} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function SettingsForm({
  matchId,
  onDone,
}: {
  matchId: string;
  onDone: () => void;
}) {
  const { meta, updateMeta } = useMatchRow(matchId);
  const { remember } = useRecentPlayers();
  const { isDoubles } = meta;
  const form = useForm<MetaDraft>({
    resolver: zodResolver(settingsSchema),
    defaultValues: metaDraft(meta),
  });
  const field = (name: keyof MetaDraft, label: string, placeholder: string) => (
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
    updateMeta(metaFromDraft(values, isDoubles)).catch((error: unknown) => {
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
    </form>
  );
}
