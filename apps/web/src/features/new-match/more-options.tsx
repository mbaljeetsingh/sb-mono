import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LookAndFeelCard } from '@/features/match/theme-picker-dialog';
import { getTheme } from '@sb/themes-react';
import { cn } from '@/lib/utils';
import type { NewMatchValues } from './new-match-form';

const DETAILS = [
  {
    name: 'eventName',
    label: 'Event',
    placeholder: 'Event (e.g. "Spring Open")',
  },
  { name: 'round', label: 'Round', placeholder: 'Round (e.g. "Quarterfinal")' },
  {
    name: 'courtLabel',
    label: 'Court or table',
    placeholder: 'Court / table (e.g. "Court 1")',
  },
] as const;

/** The rarely-changed extras behind one row: tournament fields and the theme. Opens itself when they're prefilled. */
export function MoreOptions({ onOpenThemes }: { onOpenThemes: () => void }) {
  const { control, getValues, register } = useFormContext<NewMatchValues>();
  const [isOpen, setOpen] = useState(() =>
    DETAILS.some(({ name }) => getValues(name).trim())
  );
  const [eventName, round, courtLabel, overlay, scoreboard] = useWatch({
    control,
    name: [
      'eventName',
      'round',
      'courtLabel',
      'overlayTheme',
      'scoreboardTheme',
    ],
  });
  const details = [eventName, round, courtLabel]
    .map((v) => v.trim())
    .filter(Boolean);
  const summary = [
    details.length ? details.join(' · ') : 'Event, round, court',
    `Theme: ${getTheme(overlay, 'overlay').manifest.name}`,
  ].join(' · ');

  return (
    <section>
      <Button
        type="button"
        variant="outline"
        className="h-auto w-full gap-3 p-3 text-left whitespace-normal"
        aria-expanded={isOpen}
        aria-controls="more-options"
        onClick={() => setOpen(!isOpen)}
      >
        <SlidersHorizontal className="text-fg-subtle" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">More options</span>
          <span className="block truncate text-xs font-normal text-fg-subtle">
            {summary}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'text-fg-subtle transition-transform',
            isOpen && 'rotate-180'
          )}
        />
      </Button>
      {isOpen && (
        <div id="more-options" className="mt-3 space-y-2">
          {DETAILS.map(({ name, label, placeholder }) => (
            <div key={name}>
              <Label htmlFor={`new-${name}`} className="sr-only">
                {label}
              </Label>
              <Input
                id={`new-${name}`}
                placeholder={placeholder}
                className="h-11"
                {...register(name)}
              />
            </div>
          ))}
          <div className="pt-2">
            <LookAndFeelCard
              value={{ overlay, scoreboard }}
              onOpen={onOpenThemes}
            />
          </div>
        </div>
      )}
    </section>
  );
}
