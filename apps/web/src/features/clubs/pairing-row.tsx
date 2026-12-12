import type { MatchSummary } from '@sb/engine';
import { formatRelativeTime, sportLabel } from '@sb/sync';
import { gameUnit } from '@/lib/club-table';
import { ChevronRight } from 'lucide-react';
import type { ClubMatch } from '@/data/clubs';
import type { PairingGroup, ResultItem } from '@/lib/club-results';
import { GameLine, playedAt, teamName } from './result-row';

export type ResultEntry = ResultItem & {
  match: ClubMatch;
  summary: MatchSummary | undefined;
};

/**
 * A pairing's games on one day, as one row, the same for one game or eight:
 * the names, then every game's score as a pill. Tapping it opens its games.
 */
export function PairingRow({
  group,
  hasSport,
  now,
  onOpen,
}: {
  group: PairingGroup<ResultEntry>;
  hasSport: boolean;
  now: Date;
  onOpen: () => void;
}) {
  const newest = group.items[0]!;
  const count = group.games.length;
  const when = formatRelativeTime(playedAt(newest.match), now);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full min-w-0 items-center gap-3 rounded-xl px-1 py-3 text-left transition hover:bg-muted/50"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">
            {teamName(newest.match, 'A')}
            <span className="font-normal text-fg-subtle"> v </span>
            {teamName(newest.match, 'B')}
          </span>
          <GameLine
            sport={hasSport ? sportLabel(newest.sport) : undefined}
            games={group.games}
            fallback={newest.summary?.scoreline}
            when={
              count > 1 ? `${count} ${gameUnit(newest.sport)}s · ${when}` : when
            }
          />
        </span>
        <ChevronRight className="size-4 shrink-0 text-fg-subtle" />
      </button>
    </li>
  );
}
