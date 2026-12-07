import { formatHeadline, getPreset, unitNoun } from '@sb/engine';
import { Loader2, Play } from 'lucide-react';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { SPORTS } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { useTabBarStore } from '@/stores/tab-bar';
import { missingSlots, type NewMatchValues } from './new-match-form';

/**
 * Start, with a line restating what it will create. On a phone it's pinned
 * above the floating tab bar and slides down with it; from md it sits in the
 * flow under the players.
 */
export function StartFooter() {
  const { control } = useFormContext<NewMatchValues>();
  const { isSubmitting } = useFormState({ control });
  const isTabBarHidden = useTabBarStore((state) => state.isHidden);
  const [sport, preset, isDoubles, bestOf, players] = useWatch({
    control,
    name: ['sport', 'preset', 'isDoubles', 'bestOf', 'players'],
  });
  const canCreate = missingSlots({ isDoubles, players }).length === 0;
  const { config } = getPreset(preset);
  const summary = [
    SPORTS.find((s) => s.id === sport)?.label,
    formatHeadline(config).toLowerCase(),
    isDoubles ? 'doubles' : 'singles',
    bestOf === 1 ? `single ${unitNoun(config)}` : `best of ${bestOf}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <footer
      className={cn(
        'fixed inset-x-0 bottom-0 z-10 space-y-2 border-t border-border bg-background px-4 pt-3 pb-[calc(4.75rem+env(safe-area-inset-bottom))] transition-transform duration-300 ease-out motion-reduce:transition-none md:static md:translate-y-0 md:border-t-0 md:px-0 md:pt-2 md:pb-10',
        isTabBarHidden && 'translate-y-16'
      )}
    >
      <p className="text-center text-xs text-muted-foreground">{summary}</p>
      {/* Secondary while incomplete: disabled alone is only dimmer, and a
          blocked CTA shouldn't be the loudest thing on the page. */}
      <Button
        type="submit"
        size="lg"
        variant={canCreate ? 'default' : 'secondary'}
        className="h-12 w-full text-base font-semibold"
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
    </footer>
  );
}
