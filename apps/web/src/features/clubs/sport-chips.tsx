import { type SportId, sportLabel } from '@sb/sync';
import { SportIcon } from '@sb/themes-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/** How many sports show as chips before the rest fold into "+N". */
const SHOWN = 2;

const CHIP =
  'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-muted px-2.5 text-sm font-medium';

/** A club's sports as small pills, each with its icon, like setup's. The
 *  first two show; "+N" opens the other N. */
export function SportChips({
  sports,
  className,
}: {
  sports: readonly SportId[];
  className?: string;
}) {
  const rest = sports.length - SHOWN;
  return (
    <ul aria-label="Sports" className={cn('flex flex-wrap gap-1.5', className)}>
      {sports.slice(0, rest > 0 ? SHOWN : undefined).map((sport) => (
        <li key={sport} className={CHIP}>
          <SportIcon sport={sport} className="size-4" />
          {sportLabel(sport)}
        </li>
      ))}
      {rest > 0 && (
        <li>
          <Popover>
            <PopoverTrigger
              aria-label={`${rest} more ${rest === 1 ? 'sport' : 'sports'}`}
              className={cn(CHIP, 'transition hover:bg-accent')}
            >
              +{rest}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-48 gap-1 p-2">
              <ul aria-label="More sports" className="flex flex-col">
                {sports.slice(SHOWN).map((sport) => (
                  <li
                    key={sport}
                    className="flex min-h-9 items-center gap-2 px-2 text-sm"
                  >
                    <SportIcon sport={sport} className="size-5" />
                    {sportLabel(sport)}
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        </li>
      )}
    </ul>
  );
}
