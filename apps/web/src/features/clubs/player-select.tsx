import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { NamePickerList } from '@/features/new-match/name-picker-list';
import { cn } from '@/lib/utils';

/**
 * One player of a result: a box that opens setup's name picker, searching
 * the club's names as you type. A name the club doesn't have yet joins it.
 */
export function PlayerSelect({
  label,
  names,
  exclude,
  value,
  onChange,
}: {
  label: string;
  /** The club's names. */
  names: string[];
  /** Names already picked for this result. */
  exclude: string[];
  /** The picked name, or '' for none. */
  value: string;
  onChange: (name: string) => void;
}) {
  const [isOpen, setOpen] = useState(false);
  const pick = (name: string) => {
    onChange(name);
    setOpen(false);
  };
  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            aria-label={value ? `${label}: ${value}` : label}
            className={cn(
              'h-10 w-full min-w-0 justify-between px-3 font-normal',
              !value && 'text-muted-foreground'
            )}
          />
        }
      >
        <span className="truncate">{value || label}</span>
        <ChevronDown className="text-muted-foreground" />
      </PopoverTrigger>
      {/* No taller than the room beside its box: the list scrolls inside. */}
      <PopoverContent
        side="bottom"
        align="start"
        className="max-h-(--available-height) w-72 overflow-hidden p-2"
      >
        <NamePickerList
          key={value}
          initialName={value}
          recentNames={names}
          heading="Club players"
          newLabel={(name) => `Add “${name}” to the club`}
          exclude={exclude}
          onPick={pick}
          onRemove={value ? () => pick('') : undefined}
        />
      </PopoverContent>
    </Popover>
  );
}
