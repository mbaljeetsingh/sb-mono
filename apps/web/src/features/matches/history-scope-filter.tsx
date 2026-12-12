import type { HistoryScope } from '@sb/sync';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const SCOPES = [
  { value: 'all', label: 'All matches' },
  { value: 'clubs', label: 'Club matches' },
  { value: 'personal', label: 'Not in a club' },
] as const;

/** Which matches History lists, as the club page's filter: for an account
 *  with clubs. */
export function HistoryScopeFilter({
  scope,
  onScope,
}: {
  scope: HistoryScope;
  onScope: (scope: HistoryScope) => void;
}) {
  const label = SCOPES.find((s) => s.value === scope)?.label ?? '';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="secondary"
            aria-label={`Showing: ${label}`}
            className="h-10 rounded-full px-4 font-semibold"
          />
        }
      >
        {label}
        <ChevronDown className="opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuRadioGroup
          value={scope}
          onValueChange={(next: unknown) => onScope(next as HistoryScope)}
        >
          {SCOPES.map((s) => (
            <DropdownMenuRadioItem
              key={s.value}
              value={s.value}
              closeOnSelect
              className="min-h-10"
            >
              {s.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
