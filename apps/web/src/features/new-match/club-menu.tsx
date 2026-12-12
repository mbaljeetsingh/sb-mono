import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, ChevronDown, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { type Club, clubsIRunQuery } from '@/data/clubs';
import { useAuthStore } from '@/stores/auth';

const NONE = 'none';

/** The club this match goes into, under the setup bar: the clubs you own or
 *  are an admin of, or none, with a button beside it to the chosen club's
 *  page. Shown once you run a club. */
export function ClubMenu({
  club,
  onPick,
}: {
  club: Club | null;
  onPick: (clubId: string | null) => void;
}) {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const mine = useQuery({
    ...clubsIRunQuery(userId ?? ''),
    enabled: !!userId,
  });
  const clubs = mine.data ?? (club ? [club] : []);
  if (!userId || clubs.length === 0) return null;
  const label = club?.name ?? 'No club';

  return (
    <div className="flex shrink-0 items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="secondary"
              aria-label={`Club: ${label}`}
              className="h-10 min-w-0 flex-1 justify-start rounded-full pr-3 pl-3.5 text-sm font-medium"
            />
          }
        >
          <Users className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-left">{label}</span>
          <ChevronDown className="opacity-60" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64">
          <DropdownMenuRadioGroup
            value={club?.id ?? NONE}
            onValueChange={(next: unknown) =>
              onPick(next === NONE ? null : (next as string))
            }
          >
            <DropdownMenuRadioItem
              value={NONE}
              closeOnSelect
              className="min-h-10"
            >
              No club
            </DropdownMenuRadioItem>
            {clubs.map((c) => (
              <DropdownMenuRadioItem
                key={c.id}
                value={c.id}
                closeOnSelect
                className="min-h-10"
              >
                <span className="truncate">{c.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {club && (
        <Button
          variant="secondary"
          size="icon"
          aria-label={`Open ${club.name}`}
          title="Open club page"
          className="size-10 shrink-0 rounded-full"
          render={<Link to="/c/$id" params={{ id: club.id }} />}
        >
          <ArrowUpRight />
        </Button>
      )}
    </div>
  );
}
