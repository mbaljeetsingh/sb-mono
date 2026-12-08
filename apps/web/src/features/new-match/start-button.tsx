import { Loader2, Play } from 'lucide-react';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { missingSlots, type NewMatchValues } from './new-match-form';

/** Start, which says what's missing until every box on court is filled. */
export function StartButton() {
  const { control } = useFormContext<NewMatchValues>();
  const { isSubmitting } = useFormState({ control });
  const [isDoubles, players] = useWatch({
    control,
    name: ['isDoubles', 'players'],
  });
  const canCreate = missingSlots({ isDoubles, players }).length === 0;
  return (
    // Secondary while incomplete: disabled alone is only dimmer, and a
    // blocked CTA shouldn't be the loudest thing on the page.
    <Button
      type="submit"
      size="lg"
      variant={canCreate ? 'default' : 'secondary'}
      className="h-12 w-full shrink-0 text-base font-semibold"
      disabled={!canCreate || isSubmitting}
    >
      {isSubmitting ? <Loader2 className="animate-spin" /> : <Play />}
      {isSubmitting
        ? 'Creating…'
        : canCreate
          ? 'Start match'
          : isDoubles
            ? 'Add all four players to start'
            : 'Add both players to start'}
    </Button>
  );
}
