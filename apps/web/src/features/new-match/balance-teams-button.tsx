import type { SportId } from '@sb/sync';
import { Scale } from 'lucide-react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/toast';
import type { Club } from '@/data/clubs';
import { TOOL } from '@/features/control/court-tools';
import { useClubMatches } from '@/features/clubs/use-club-matches';
import { cleanPlayerName } from '@/lib/club-players';
import { evenSplits, hasGamesFor } from '@/lib/even-teams';
import type { NewMatchValues } from './new-match-form';

type Four = [string, string, string, string];

const fold = (name: string) => cleanPlayerName(name).toLowerCase();

/**
 * Setup's Balance teams, for a club's doubles: the four on court paired up as
 * evenly as their results in the club allow. A newcomer counts as average
 * until they've played; the near side keeps its first player. Like the other
 * court tools it's there from the start, ready once all four are club players.
 */
export function BalanceTeamsButton({
  club,
  asMenuItem = false,
}: {
  club: Club;
  /** A phone's setup keeps it in the More menu beside the tools. */
  asMenuItem?: boolean;
}) {
  const { control } = useFormContext<NewMatchValues>();
  const players = useWatch({ control, name: 'players' });
  const idOf = new Map(
    club.players
      .filter((player) => !player.isRemoved)
      .map((player) => [fold(player.name), player.id])
  );
  const ids = (['a1', 'a2', 'b1', 'b2'] as const).map((slot) =>
    idOf.get(fold(players[slot]))
  );
  // The club's results load only once there's a four to balance.
  return ids.every(Boolean) ? (
    <ReadyButton club={club} four={ids as Four} asMenuItem={asMenuItem} />
  ) : (
    <BalanceButton isDisabled asMenuItem={asMenuItem} />
  );
}

function ReadyButton({
  club,
  four,
  asMenuItem,
}: {
  club: Club;
  four: Four;
  asMenuItem: boolean;
}) {
  const { control, getValues, setValue } = useFormContext<NewMatchValues>();
  const sport = useWatch({ control, name: 'sport' }) as SportId;
  const { results, isLoading } = useClubMatches(club.id);
  const nameOf = new Map(club.players.map((p) => [p.id, p.name]));
  const name = (id: string) => nameOf.get(id) ?? '';
  const [p, q] = four;

  const balance = () => {
    if (!hasGamesFor(four, results, sport)) {
      toast('No games to go by yet: play a few first.');
      return;
    }
    const best = evenSplits(four, results, sport)[0]!;
    // The near side keeps its first player.
    const [near, far] = best.a.includes(p)
      ? [best.a, best.b]
      : [best.b, best.a];
    const partner = near[0] === p ? near[1] : near[0];
    if (partner === q) {
      toast('These are already the fairest teams.');
      return;
    }
    const before = getValues('players');
    setValue(
      'players',
      { a1: name(p), a2: name(partner), b1: name(far[0]), b2: name(far[1]) },
      { shouldValidate: true }
    );
    toast(
      `Balanced: ${name(p)} + ${name(partner)} v ${name(far[0])} + ${name(far[1])}`,
      {
        action: {
          label: 'Undo',
          onAction: () => setValue('players', before, { shouldValidate: true }),
        },
      }
    );
  };

  return (
    <BalanceButton
      isDisabled={isLoading}
      onClick={balance}
      asMenuItem={asMenuItem}
    />
  );
}

const BALANCE_TITLE = 'Pair these four as evenly as their results allow';

function BalanceButton({
  isDisabled,
  onClick,
  asMenuItem,
}: {
  isDisabled: boolean;
  onClick?: () => void;
  asMenuItem: boolean;
}) {
  if (asMenuItem) {
    return (
      <DropdownMenuItem
        className="min-h-10"
        title={BALANCE_TITLE}
        disabled={isDisabled}
        onClick={onClick}
      >
        <Scale />
        Balance teams
      </DropdownMenuItem>
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      className={TOOL}
      title={BALANCE_TITLE}
      disabled={isDisabled}
      onClick={onClick}
    >
      <Scale />
      <span className="@max-xs:sr-only">Balance teams</span>
    </Button>
  );
}
