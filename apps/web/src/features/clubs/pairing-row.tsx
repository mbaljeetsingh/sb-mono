import type { MatchSummary } from '@sb/engine';
import { sportLabel } from '@sb/sync';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type { ClubMatch } from '@/data/clubs';
import type { PairingGroup, ResultItem } from '@/lib/club-results';
import { ResultRow, SideName, teamName } from './result-row';

export type ResultEntry = ResultItem & {
  match: ClubMatch;
  summary: MatchSummary | undefined;
};

/**
 * The same pairing's games on one day, as one row: games won across them
 * and every game's score. Tapping it lists the games, each to open or
 * delete on its own.
 */
export function PairingRow({
  clubId,
  group,
  isOwner,
  hasSport,
  now,
}: {
  clubId: string;
  group: PairingGroup<ResultEntry>;
  isOwner: boolean;
  hasSport: boolean;
  now: Date;
}) {
  const [isOpen, setOpen] = useState(false);
  const newest = group.items[0]!;
  const { a, b } = group.gamesWon;
  const leader = a > b ? 'A' : b > a ? 'B' : null;
  const scores = group.games.map((g) => `${g.a}–${g.b}`).join(' · ');
  return (
    <li className="flex flex-col py-1">
      {/* The whole row is the tap target. */}
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setOpen((open) => !open)}
        className="group flex min-w-0 items-center gap-2 rounded-xl py-2 pr-1 text-left"
      >
        {/* Left, apart from the delete buttons on the right. */}
        <ChevronRight className="size-4 shrink-0 text-fg-muted transition-transform group-aria-expanded:rotate-90" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm">
            <SideName
              name={teamName(newest.match, 'A')}
              winner={leader}
              side="A"
            />
            <span className="text-fg-subtle"> v </span>
            <SideName
              name={teamName(newest.match, 'B')}
              winner={leader}
              side="B"
            />
          </span>
          <span className="block truncate text-xs text-fg-muted">
            {hasSport && `${sportLabel(newest.sport)} · `}
            {group.games.length} games · {scores}
          </span>
        </span>
        <span className="shrink-0 font-mono text-sm font-semibold">
          {a}–{b}
        </span>
        {/* Where single rows have their delete button. */}
        {isOwner && <span aria-hidden className="w-8 shrink-0" />}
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
              hasSport={false}
              now={now}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
