import type { MatchSummary } from '@sb/engine';
import { sportLabel } from '@sb/sync';
import { ChevronDown } from 'lucide-react';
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
        className="group flex min-w-0 items-center gap-3 rounded-xl px-1 py-2 text-left"
      >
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
            {/* What opens the row: the games it holds. */}
            <span className="font-medium text-foreground">
              {group.games.length} games
              <ChevronDown className="ml-0.5 inline size-3.5 -translate-y-px transition-transform group-aria-expanded:rotate-180" />
            </span>
            {' · '}
            {scores}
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
