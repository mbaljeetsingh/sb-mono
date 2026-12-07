import { UserMinus, UserPlus } from 'lucide-react';
import { type RefObject, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useLongPress } from '@/hooks/use-long-press';
import { useVibrate } from '@/hooks/use-vibrate';
import { suggestNames } from '@/lib/recent-players';

// The picker's body: a name field over the recent players, filtered as you
// type. Enter or "Use …" places the typed name; a recent name places itself.
// Long-press, or Delete (Backspace once the field is empty) on the
// highlighted name, forgets it.

const TYPED = '\u0000typed';
const fold = (s: string) => s.trim().toLowerCase();

export type NamePickerListProps = {
  initialName: string;
  recentNames: string[];
  /** Names already on court; hidden from the list. */
  exclude: string[];
  isHintVisible: boolean;
  onPick: (name: string) => void;
  onForget: (name: string) => void;
  /** Present when the box holds a player. */
  onRemove?: () => void;
};

export function NamePickerList({
  initialName,
  recentNames,
  exclude,
  isHintVisible,
  onPick,
  onForget,
  onRemove,
}: NamePickerListProps) {
  const [query, setQuery] = useState(initialName);
  const [highlight, setHighlight] = useState<string | null>(null);
  const isSwallowingAction = useRef(false);
  const typed = query.trim();
  // Renaming starts from the current name; the whole list shows until the
  // field is edited.
  const filterBy = query === initialName ? '' : query;
  const suggestions = suggestNames(recentNames, filterBy, exclude);
  const isTypedListed = suggestions.some((n) => fold(n) === fold(typed));

  const forget = (name: string) => {
    setHighlight(null);
    onForget(name);
  };

  const run = (value: string) => {
    if (isSwallowingAction.current) {
      isSwallowingAction.current = false;
      return;
    }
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
      // A click that ends a long-press is swallowed once; a new press or key
      // starts clean, so a press that ended off the list can't eat the next.
      onPointerDownCapture={() => {
        isSwallowingAction.current = false;
      }}
      className="rounded-none bg-transparent p-0"
    >
      <CommandInput
        autoFocus
        autoComplete="off"
        enterKeyHint="done"
        placeholder="Player name"
        aria-label="Player name"
        className="text-base"
        onKeyDown={(event) => {
          isSwallowingAction.current = false;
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
      <CommandList className="max-h-[min(18rem,40dvh)] px-1 pt-1">
        {typed && !isTypedListed && typed !== initialName && (
          <CommandItem value={TYPED} label={typed} className="min-h-11">
            <UserPlus />
            <span className="truncate">Use “{typed}”</span>
          </CommandItem>
        )}
        {suggestions.length > 0 && (
          <CommandGroup heading="Recent players">
            {suggestions.map((name) => (
              <RecentName
                key={name}
                name={name}
                swallow={isSwallowingAction}
                onForget={forget}
              />
            ))}
          </CommandGroup>
        )}
      </CommandList>
      {suggestions.length > 0 && isHintVisible && (
        <p className="px-3 pt-1 text-xs text-fg-subtle">
          Long-press a name to remove it
        </p>
      )}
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
  swallow,
  onForget,
}: {
  name: string;
  swallow: RefObject<boolean>;
  onForget: (name: string) => void;
}) {
  const { vibrate } = useVibrate();
  const longPress = useLongPress(() => {
    vibrate(15);
    swallow.current = true;
    onForget(name);
  });
  return (
    <CommandItem
      value={name}
      label={name}
      title={`Tap to use · long-press (or Delete) to remove ${name}`}
      className="min-h-11 select-none"
      {...longPress.handlers}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="truncate">{name}</span>
    </CommandItem>
  );
}
