import type { ClubMatch } from '@/data/clubs';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export const teamName = (match: ClubMatch, side: 'A' | 'B') =>
  (side === 'A' ? match.team_name_a : match.team_name_b)?.trim() ||
  `Team ${side}`;

export const playedAt = (match: ClubMatch) =>
  match.ended_at ?? match.updated_at;

/**
 * The second line of a result: the sport (in a club playing more than one),
 * each game's score as a pill (side A first, the winner's points marked),
 * and when. Games, never totals: a list mixing points (21–15) with games won
 * (2–1) reads both as scores.
 */
export function GameLine({
  sport,
  games,
  fallback,
  when,
}: {
  sport?: string;
  games: readonly { a: number; b: number }[];
  /** Shown when no game finished (a walkover). */
  fallback?: string | null;
  when: string;
}) {
  const points = (n: number, other: number) => (
    <span className={cn(n > other && 'text-success')}>{n}</span>
  );
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-fg-muted">
      {sport && <span className="mr-1">{sport}</span>}
      {games.map((g, index) => (
        <Badge key={index} variant="secondary" className="font-mono">
          {points(g.a, g.b)}–{points(g.b, g.a)}
        </Badge>
      ))}
      {!games.length && fallback && (
        <Badge variant="secondary" className="font-mono">
          {fallback}
        </Badge>
      )}
      <span className="ml-1">{when}</span>
    </span>
  );
}
