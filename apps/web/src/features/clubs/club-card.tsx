import { type SportId, sportLabel } from '@sb/sync';
import { SportIcon } from '@sb/themes-react';
import { Link } from '@tanstack/react-router';
import { ChevronRight, Users } from 'lucide-react';
import type { ReactNode } from 'react';

/** One club in a list: its sports, name and a line about it. */
export function ClubCard({
  clubId,
  name,
  sports,
  detail,
}: {
  clubId: string;
  name: string;
  /** Unknown for a club only visited (the device keeps its name). */
  sports?: readonly SportId[];
  detail: ReactNode;
}) {
  return (
    <li>
      <Link
        to="/c/$id"
        params={{ id: clubId }}
        className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition hover:border-border-strong"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
          {sports?.length === 1 ? (
            <SportIcon sport={sports[0]!} className="size-5" />
          ) : sports?.length ? (
            <Users className="size-5" />
          ) : (
            <span className="text-sm font-bold">{name.slice(0, 1)}</span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{name}</span>
          <span className="block truncate text-sm text-fg-muted">
            {sports?.length ? `${sports.map(sportLabel).join(', ')} · ` : ''}
            {detail}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-fg-subtle" />
      </Link>
    </li>
  );
}
