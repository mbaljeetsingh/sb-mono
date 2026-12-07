import { getTheme } from '@sb/themes-react';
import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { LookAndFeelCard } from '@/features/match/theme-picker-dialog';
import type { NewMatchValues } from './new-match-form';

const DETAILS = [
  { name: 'eventName', label: 'Event', placeholder: 'e.g. Spring Open' },
  { name: 'round', label: 'Round', placeholder: 'e.g. Quarterfinal' },
  { name: 'courtLabel', label: 'Court or table', placeholder: 'e.g. Court 1' },
] as const;

/** The rarely-changed extras behind one button: tournament fields and the
 *  broadcast theme. The button carries a dot once any are set. */
export function MoreOptions({
  isCompact,
  onOpenThemes,
}: {
  isCompact: boolean;
  onOpenThemes: () => void;
}) {
  const { control, register } = useFormContext<NewMatchValues>();
  const [isOpen, setOpen] = useState(false);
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
    <>
      <Button
        type="button"
        variant="secondary"
        size="icon-lg"
        aria-label={`More options: ${summary}`}
        title={summary}
        className="relative size-11"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal />
        {details.length > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-2 right-2 size-2 rounded-full bg-primary"
          />
        )}
      </Button>
      <Sheet open={isOpen} onOpenChange={(open: boolean) => setOpen(open)}>
        <SheetContent
          side={isCompact ? 'bottom' : 'right'}
          className={
            isCompact
              ? 'max-h-[90svh] overflow-y-auto rounded-t-2xl px-4 pb-[max(2rem,env(safe-area-inset-bottom))]'
              : 'overflow-y-auto px-4'
          }
        >
          <SheetHeader className="px-0 pt-4 pb-2">
            <SheetTitle className="text-lg">More options</SheetTitle>
            <SheetDescription className="text-xs">
              Shown on the overlay and the TV scoreboard.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-3">
            {DETAILS.map(({ name, label, placeholder }) => (
              <div key={name} className="space-y-1.5">
                <Label htmlFor={`new-${name}`}>{label}</Label>
                <Input
                  id={`new-${name}`}
                  placeholder={placeholder}
                  className="h-11"
                  {...register(name)}
                />
              </div>
            ))}
            <div className="pt-3">
              <LookAndFeelCard
                value={{ overlay, scoreboard }}
                onOpen={() => {
                  setOpen(false);
                  onOpenThemes();
                }}
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
