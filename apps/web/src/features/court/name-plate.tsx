import type { SideId } from '@sb/engine';
import { SportIcon } from '@sb/themes-react';
import type { SportId } from '@/lib/sports';

// What stands on the court for a player: a dark plate with a team-colour bar
// (team colours painted straight on a mat measure 1.85–3.9:1; the plate
// keeps them legible on any floor), then a white Serving chip or a Receiving
// outline. Sizes are in em of the plate, which the court sets from its scale.

export const teamFill = (side: SideId) =>
  side === 'A' ? 'var(--team-a-fill)' : 'var(--team-b-fill)';

export function NamePlate({ side, name }: { side: SideId; name: string }) {
  return (
    <span className="inline-flex h-[1.7em] max-w-[max(100%,7em)] items-center gap-[0.35em] rounded-[0.45em] bg-name-plate pr-[0.55em] pl-[0.35em] font-bold tracking-[-0.01em] text-name-plate-foreground">
      <span
        className="h-[1em] w-[0.25em] shrink-0 rounded-full"
        style={{ background: teamFill(side) }}
      />
      <span className="truncate leading-none">{name}</span>
    </span>
  );
}

export function ServingChip({
  sport,
  label,
}: {
  sport: SportId;
  label: string;
}) {
  return (
    <span className="inline-flex h-[2.2em] items-center gap-[0.45em] rounded-full bg-serving-chip pr-[0.85em] pl-[0.6em] font-bold whitespace-nowrap text-serving-chip-foreground">
      <SportIcon sport={sport} className="size-[1.3em]" />
      {label}
    </span>
  );
}

export function ReceivingChip({
  label,
  color,
}: {
  label: string;
  color: string;
}) {
  return (
    <span
      className="inline-flex h-[2.2em] items-center rounded-full border-[1.5px] px-[0.8em] font-bold whitespace-nowrap"
      style={{ color, borderColor: color }}
    >
      {label}
    </span>
  );
}
