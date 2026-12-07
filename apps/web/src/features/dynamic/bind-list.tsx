import { useQuery } from '@tanstack/react-query';
import { Check, Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { bindableMatchesQuery } from '@/data/bindable-matches';
import { MatchLine } from '@/features/profile/match-line';

/** The owner's recent matches; one tap puts a match on air. */
export function BindList({
  ownerId,
  onAirId,
  onPutOnAir,
}: {
  ownerId: string;
  onAirId: string | null;
  onPutOnAir: (matchId: string) => void;
}) {
  const { data: matches } = useQuery(bindableMatchesQuery(ownerId));
  if (!matches) return null;
  if (!matches.length) {
    return (
      <p className="py-6 text-center text-sm text-fg-muted">
        No matches yet. Create one and it'll appear here.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {matches.map((match) => (
        <li
          key={match.id}
          className="flex items-center gap-3 rounded-md border border-border bg-surface p-3"
        >
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-fg-muted">
            <Radio className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <MatchLine
              teamA={match.team_name_a}
              teamB={match.team_name_b}
              summary={match.summary}
              themeId={match.overlay_theme_id}
            />
          </span>
          {match.id === onAirId ? (
            <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-brand">
              <Check className="size-4" /> On air
            </span>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onPutOnAir(match.id)}
            >
              Put on air
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
