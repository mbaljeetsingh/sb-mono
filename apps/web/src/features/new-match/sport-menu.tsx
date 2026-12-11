import { SportIcon } from '@sb/themes-react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SPORTS, type SportId } from '@sb/sync';

const SPORT_OPTIONS = SPORTS.filter((s) => s.enabled);

/** The sport, as a pill over the court: the first decision on setup. Also
 *  a club's sport picker, given the club's sports as `options`. */
export function SportMenu({
  value,
  onChange,
  options,
}: {
  value: SportId;
  onChange: (sport: SportId) => void;
  /** The sports to offer; every sport by default. */
  options?: readonly SportId[];
}) {
  const label = SPORTS.find((s) => s.id === value)?.label ?? value;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="lg"
            aria-label={`Sport: ${label}`}
            className="h-11 min-w-0 shrink rounded-full pr-3.5 pl-3 text-base font-semibold"
          />
        }
      >
        <SportIcon sport={value} className="size-5" />
        <span className="truncate">{label}</span>
        <ChevronDown className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next: unknown) => onChange(next as SportId)}
        >
          {SPORT_OPTIONS.filter((s) => !options || options.includes(s.id)).map(
            (s) => (
              <DropdownMenuRadioItem
                key={s.id}
                value={s.id}
                closeOnSelect
                className="min-h-10"
              >
                <SportIcon sport={s.id} className="size-5" />
                {s.label}
              </DropdownMenuRadioItem>
            )
          )}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
