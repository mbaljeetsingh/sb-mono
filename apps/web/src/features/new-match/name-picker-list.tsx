import { suggestNames } from '@sb/sync';
import { UserMinus, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';

// The picker's body: a name field over the recent players, filtered as you
// type. Enter or "Use …" places the typed name; a recent name places itself.
// Each recent name's ×, or Delete (Backspace once the field is empty) on the
// highlighted one, forgets it, with Undo in a toast.

const TYPED = '\u0000typed';
const fold = (s: string) => s.trim().toLowerCase();

export type NamePickerListProps = {
  initialName: string;
  recentNames: string[];
  /** Names already on court; hidden from the list. */
  exclude: string[];
  onPick: (name: string) => void;
  /** Absent for a club's names, which the owner edits on the club page. */
  onForget?: (name: string) => void;
  /** The list's heading; "Recent players" by default. */
  heading?: string;
  /** Present when the box holds a player. */
  onRemove?: () => void;
  /** The typed name's row; "Use …" by default, "Add … to the club" in one. */
  newLabel?: (name: string) => string;
};

export function NamePickerList({
  initialName,
  recentNames,
  exclude,
  onPick,
  onForget,
  heading = 'Recent players',
  onRemove,
  newLabel = (name) => `Use “${name}”`,
}: NamePickerListProps) {
  const [query, setQuery] = useState(initialName);
  const [highlight, setHighlight] = useState<string | null>(null);
  const typed = query.trim();
  // Renaming starts from the current name; the whole list shows until the
  // field is edited.
  const filterBy = query === initialName ? '' : query;
  const suggestions = suggestNames(recentNames, filterBy, exclude);
  const isTypedListed = suggestions.some((n) => fold(n) === fold(typed));

  const forget = (name: string) => {
    if (!onForget) return;
    setHighlight(null);
    onForget(name);
  };

  const run = (value: string) => {
    if (value !== TYPED) onPick(value);
    else if (typed) onPick(typed);
  };

  return (
    <Command
      filter={false}
      autoHighlight={false}
      query={query}
      onQueryChange={(next: string) => setQuery(next)}
      value={highlight}
      onValueChange={(next: string | null) => setHighlight(next)}
      onAction={run}
      // Shrinks with a popover held to the screen; the list gives way.
      className="min-h-0 rounded-none bg-transparent p-0"
    >
      <CommandInput
        autoFocus
        autoComplete="off"
        enterKeyHint="done"
        placeholder="Player name"
        aria-label="Player name"
        className="text-base"
        onKeyDown={(event) => {
          const recent = highlight && highlight !== TYPED ? highlight : null;
          if (event.key === 'Enter' && !highlight && typed) {
            event.preventDefault();
            onPick(typed);
          } else if (
            recent &&
            (event.key === 'Delete' || (event.key === 'Backspace' && !query))
          ) {
            event.preventDefault();
            forget(recent);
          }
        }}
      />
      <CommandList className="max-h-[min(18rem,40dvh)] min-h-0 px-1 pt-1">
        {typed && !isTypedListed && typed !== initialName && (
          <CommandItem value={TYPED} label={typed} className="min-h-11">
            <UserPlus />
            <span className="truncate">{newLabel(typed)}</span>
          </CommandItem>
        )}
        {suggestions.length > 0 && (
          <CommandGroup heading={heading}>
            {suggestions.map((name) => (
              <RecentName
                key={name}
                name={name}
                onForget={onForget ? forget : undefined}
              />
            ))}
          </CommandGroup>
        )}
      </CommandList>
      {onRemove && (
        <div className="border-t border-border p-1 mt-1">
          <Button
            type="button"
            variant="ghost"
            className="h-11 w-full justify-start text-destructive"
            onClick={onRemove}
          >
            <UserMinus />
            Take {initialName} off court
          </Button>
        </div>
      )}
    </Command>
  );
}

function RecentName({
  name,
  onForget,
}: {
  name: string;
  onForget?: (name: string) => void;
}) {
  return (
    <CommandItem
      value={name}
      label={name}
      // The row's own check mark (last child) would push the × inwards.
      className="min-h-11 py-0 pr-0 [&>svg:last-child]:hidden"
    >
      <span className="flex-1 truncate">{name}</span>
      {onForget && (
        <>
          {/* Stops its press reaching the row, which would place the name. */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${name} from recent players`}
            title="Remove from recent players"
            className="size-10 text-fg-muted"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onForget(name);
            }}
          >
            <X />
          </Button>
        </>
      )}
    </CommandItem>
  );
}
