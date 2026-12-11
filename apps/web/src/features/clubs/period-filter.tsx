import { ChevronDown, User, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Count, Period } from '@/lib/club-table';

export type Kind = 'doubles' | 'singles';

const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
] as const;
const COUNTS = [
  { value: 'games', label: 'Games', setLabel: 'Sets' },
  { value: 'matches', label: 'Matches', setLabel: 'Matches' },
] as const;
export const KINDS = [
  { value: 'doubles', label: 'Doubles' },
  { value: 'singles', label: 'Singles' },
] as const;

/** What an empty leaderboard or results list says, per period. */
export const EMPTY: Record<Period, string> = {
  today: 'No results today yet.',
  week: 'No results this week yet.',
  month: 'No results this month yet.',
  all: 'No results yet. They show here as games finish.',
};

/**
 * The period a club card shows (today, this week, this month, all time) and,
 * on the leaderboard, doubles or singles (where a sport has both) and games
 * or matches: one dropdown, on the leaderboard and on Results.
 */
export function PeriodFilter({
  period,
  onPeriod,
  kind,
  onKind,
  count,
  onCount,
  unit = 'game',
}: {
  period: Period;
  onPeriod: (period: Period) => void;
  /** Null hides the doubles-or-singles choice. */
  kind?: Kind | null;
  onKind?: (kind: Kind) => void;
  /** Absent hides games or matches (Results lists matches). */
  count?: Count;
  onCount?: (count: Count) => void;
  /** What the sport's games are: sets in tennis and padel. */
  unit?: 'game' | 'set';
}) {
  const countLabel = (c: (typeof COUNTS)[number]) =>
    unit === 'set' ? c.setLabel : c.label;
  const periodLabel = PERIODS.find((p) => p.value === period)?.label ?? '';
  const label = [
    periodLabel,
    kind && KINDS.find((k) => k.value === kind)?.label,
    count && countLabel(COUNTS.find((c) => c.value === count) ?? COUNTS[0]),
  ]
    .filter(Boolean)
    .join(' · ');
  // As the setup court's net chip: one figure for singles, two for doubles.
  const KindIcon = kind === 'singles' ? User : Users;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="secondary"
            aria-label={`Showing: ${label}`}
            className="h-11 rounded-full px-4 font-semibold"
          />
        }
      >
        {kind && <KindIcon aria-hidden="true" />}
        {periodLabel}
        <ChevronDown className="opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Period</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={period}
            onValueChange={(next: unknown) => onPeriod(next as Period)}
          >
            {PERIODS.map((p) => (
              <DropdownMenuRadioItem
                key={p.value}
                value={p.value}
                closeOnSelect
                className="min-h-10"
              >
                {p.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {kind && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Players</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={kind}
                onValueChange={(next: unknown) => onKind?.(next as Kind)}
              >
                {KINDS.map((k) => (
                  <DropdownMenuRadioItem
                    key={k.value}
                    value={k.value}
                    closeOnSelect
                    className="min-h-10"
                  >
                    {k.value === 'singles' ? <User /> : <Users />}
                    {k.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>
        )}
        {count && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Count</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={count}
                onValueChange={(next: unknown) => onCount?.(next as Count)}
              >
                {COUNTS.map((c) => (
                  <DropdownMenuRadioItem
                    key={c.value}
                    value={c.value}
                    closeOnSelect
                    className="min-h-10"
                  >
                    {countLabel(c)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
