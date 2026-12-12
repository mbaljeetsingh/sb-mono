import type { SportId } from '@sb/sync';
import { Scale } from 'lucide-react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import type { Club } from '@/data/clubs';
import { TOOL } from '@/features/control/court-tools';
import { useClubMatches } from '@/features/clubs/use-club-matches';
import { cleanPlayerName } from '@/lib/club-players';
import { evenSplits, hasGamesFor } from '@/lib/even-teams';
import type { NewMatchValues } from './new-match-form';

const fold = (name: string) => cleanPlayerName(name).toLowerCase();

/**
 * Setup's Balance teams, for a club's doubles: the four on court paired up as
 * evenly as their results in the club allow. A newcomer counts as average
 * until they've played; the near side keeps its first player.
 */
export function BalanceTeamsButton({ club }: { club: Club }) {
  const { control, getValues, setValue } = useFormContext<NewMatchValues>();
  const [sport, players] = useWatch({ control, name: ['sport', 'players'] });
  const { results, isLoading } = useClubMatches(club.id);
  const idOf = new Map(
    club.players
      .filter((player) => !player.isRemoved)
      .map((player) => [fold(player.name), player.id])
  );
  const nameOf = new Map(club.players.map((p) => [p.id, p.name]));
  const slots = ['a1', 'a2', 'b1', 'b2'] as const;
  const ids = slots.map((slot) => idOf.get(fold(players[slot])));
  // Like the other court tools: there from the start, ready with all four.
  const isReady = ids.every(Boolean);
  const [p, q, r, s] = ids as [string, string, string, string];

  const balance = () => {
    const four: [string, string, string, string] = [p, q, r, s];
    if (!hasGamesFor(four, results, sport as SportId)) {
      toast('No games to go by yet: play a few first.');
      return;
    }
    const best = evenSplits(four, results, sport as SportId)[0]!;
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
    const name = (id: string) => nameOf.get(id) ?? '';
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
    <Button
      type="button"
      variant="outline"
      className={TOOL}
      title="Pair these four as evenly as their results allow"
      disabled={!isReady || isLoading}
      onClick={balance}
    >
      <Scale />
      <span className="@max-xs:sr-only">Balance teams</span>
    </Button>
  );
}
