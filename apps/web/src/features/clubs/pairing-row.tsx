import type { MatchSummary } from '@sb/engine';
import { formatRelativeTime, sportLabel } from '@sb/sync';
import { ChevronDown, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ClubMatch } from '@/data/clubs';
import type { PairingGroup, ResultItem } from '@/lib/club-results';
import {
  GameLine,
  type GamesAction,
  playedAt,
  ResultRow,
  SideName,
  teamName,
} from './result-row';

export type ResultEntry = ResultItem & {
  match: ClubMatch;
  summary: MatchSummary | undefined;
};

/**
 * The same pairing's games on one day, as one row: every game's score as a
 * pill. Tapping it lists the matches, with their winners, each to open or
 * delete on its own.
 */
export function PairingRow({
  clubId,
  group,
  isOwner,
  gamesOf,
  hasSport,
  now,
}: {
  clubId: string;
  group: PairingGroup<ResultEntry>;
  isOwner: boolean;
  gamesOf?: (entry: ResultEntry) => GamesAction | undefined;
  hasSport: boolean;
  now: Date;
}) {
  const [isOpen, setOpen] = useState(false);
  const newest = group.items[0]!;
  // Adding where any of its games allows it; else fixing, where one can.
  const actions = group.items.flatMap((item) => gamesOf?.(item) ?? []);
  const games =
    actions.find((a) => a.label === 'Add / edit games') ?? actions[0];
  return (
    <li className="flex flex-col py-1">
      {/* The whole row is the tap target. */}
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setOpen((open) => !open)}
        className="group flex min-w-0 items-center gap-3 rounded-xl px-1 py-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm">
            <SideName
              name={teamName(newest.match, 'A')}
              winner={null}
              side="A"
            />
            <span className="text-fg-subtle"> v </span>
            <SideName
              name={teamName(newest.match, 'B')}
              winner={null}
              side="B"
            />
          </span>
          {/* Who's ahead shows once it's opened: the row is the games, not
              a match result. */}
          <GameLine
            sport={hasSport ? sportLabel(newest.sport) : undefined}
            games={group.games}
            when={formatRelativeTime(playedAt(newest.match), now)}
          />
        </span>
        {/* In the column single rows keep for their menu; -mr-1 undoes the
            row's padding, so it centres on their menu buttons. */}
        <span className="-mr-1 flex size-7 shrink-0 items-center justify-center text-fg-muted">
          <ChevronDown className="size-4 transition-transform group-aria-expanded:rotate-180" />
        </span>
      </button>
      {isOpen && (
        <ul className="ml-2 flex flex-col divide-y divide-border border-l border-border pl-3">
          {group.items.map((item) => (
            <ResultRow
              key={item.id}
              clubId={clubId}
              match={item.match}
              summary={item.summary}
              isOwner={isOwner}
              games={gamesOf?.(item)}
              hasSport={false}
              now={now}
            />
          ))}
          {games && (
            <li className="py-1">
              <Button
                variant="ghost"
                size="sm"
                className="text-fg-muted"
                onClick={games.open}
              >
                <Pencil />
                {games.label === 'Edit score' ? 'Edit scores' : games.label}
              </Button>
            </li>
          )}
        </ul>
      )}
    </li>
  );
}
