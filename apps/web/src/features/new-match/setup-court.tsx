import {
  type CourtOrientation,
  type CourtSeat,
  type CourtZone,
  openingSeat,
  courtNamesOf,
  isPartnerSlot,
  namesOnCourt,
  pickerDescription,
  pickerTitle,
} from '@sb/court';
import type { SideId } from '@sb/engine';
import { Plus, User, Users } from 'lucide-react';
import { useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Court } from '@/features/court/court';
import { readStorage } from '@/hooks/use-local-storage';
import { courtFloor } from '@/lib/court-colors';
import type { RecentPlayers } from '@sb/app';
import { cn } from '@/lib/utils';
import { NamePicker } from './name-picker';
import type { NewMatchValues } from './new-match-form';
import type { SetupPlayers } from './use-setup-players';

// The court as the players form: tap a service court (squash: a half) to
// place or change a player there through the name picker. Team A takes the
// near end; Switch server under the court picks who serves first.

// Squash serves from the left box here, so each player's plate sits in the
// half (left: A, right: B) their taps open.
const seatFor = (server: SideId, isSquash: boolean): CourtSeat => {
  const seat = openingSeat(server);
  return isSquash ? { ...seat, serverCourt: 'left' } : seat;
};

const zoneKey = (zone: CourtZone) =>
  zone.kind === 'box' ? `${zone.side}-${zone.court}` : `${zone.side}-half`;

const courtColorOf = (sport: string): string | undefined => {
  const stored = readStorage<Record<string, unknown>>('sb:court-color', {});
  const id = stored?.[sport];
  return typeof id === 'string' ? id : undefined;
};

export function SetupCourt({
  setup,
  recent,
  clubNames,
  onNewClubName,
  orientation,
  isCompact,
  hasFloor = false,
  className,
}: {
  setup: SetupPlayers;
  recent: RecentPlayers;
  /** A club match picks from the club's list instead of recent names. */
  clubNames: string[] | null;
  /** A name typed in a club match, which joins the club. */
  onNewClubName?: (name: string) => void;
  orientation: CourtOrientation;
  isCompact: boolean;
  /** A phone: the court fills its column and the space its shape leaves is
   *  floor, a dark shade of the court's own colour, not an empty gap. */
  hasFloor?: boolean;
  className?: string;
}) {
  const { control } = useFormContext<NewMatchValues>();
  const sport = useWatch({ control, name: 'sport' });
  const area = useRef<HTMLDivElement>(null);
  const { isDoubles, players, editing } = setup;
  const isSquash = sport === 'squash';
  const isEmpty = (zone: CourtZone) => !setup.currentName(setup.slotAt(zone));
  const label = (zone: CourtZone) =>
    `${setup.currentName(setup.slotAt(zone)) || 'Add player'}, ${describe(zone, isSquash)}`;

  const open = (zone: CourtZone) =>
    setup.open(
      zone,
      (at) =>
        area.current?.querySelector<HTMLElement>(
          `[data-zone="${zoneKey(at)}"]`
        ) ?? area.current
    );

  return (
    <div
      ref={area}
      className={cn(
        'relative min-h-0 min-w-0',
        hasFloor && 'rounded-2xl',
        className
      )}
      style={
        hasFloor
          ? {
              background: courtFloor(sport, courtColorOf(sport)),
            }
          : undefined
      }
    >
      <Court
        sport={sport}
        isDoubles={isDoubles}
        orientation={orientation}
        nearSide="A"
        mode="setup"
        seat={seatFor(setup.firstServer, isSquash)}
        names={courtNamesOf(isDoubles, players)}
        colorId={courtColorOf(sport)}
        selectedZone={editing?.zone.kind === 'box' ? editing.zone : null}
        onZone={open}
        zoneLabel={label}
        renderBox={(zone) => (
          <span
            data-zone={zoneKey(zone)}
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            {isEmpty(zone) &&
              // Singles: one box a side, the court its player stands in.
              (isDoubles || zone.kind !== 'box' || zone.court === 'right') && (
                <AddPrompt />
              )}
          </span>
        )}
      />
      {isSquash ? (
        <SquashHalves orientation={orientation} isEmpty={isEmpty} />
      ) : (
        <NetChip isDoubles={isDoubles} />
      )}
      {editing && (
        <NamePicker
          slot={editing.slot}
          isOpen
          isCompact={isCompact}
          anchor={editing.anchor}
          title={pickerTitle(editing.slot, players, isDoubles)}
          description={pickerDescription(editing.slot, sport)}
          initialName={setup.currentName(editing.slot)}
          recentNames={clubNames ?? recent.names}
          heading={clubNames ? 'Club players' : undefined}
          newLabel={clubNames ? addToClubLabel : undefined}
          exclude={namesOnCourt(
            players,
            isDoubles || isPartnerSlot(editing.slot),
            editing.slot
          )}
          onPick={(name) => {
            setup.place(editing.slot, name);
            onNewClubName?.(name);
          }}
          onForget={clubNames ? undefined : setup.forget}
          onRemove={
            setup.currentName(editing.slot)
              ? () => setup.clear(editing.slot)
              : undefined
          }
          onClose={setup.close}
        />
      )}
    </div>
  );
}

const addToClubLabel = (name: string) => `Add “${name}” to the club`;

const describe = (zone: CourtZone, isSquash: boolean) => {
  const team = `Team ${zone.side}`;
  return zone.kind === 'half' || isSquash
    ? team
    : `${team}, ${zone.court} service court`;
};

function AddPrompt() {
  return (
    <span className="flex size-[72%] max-h-28 max-w-28 flex-col items-center justify-center gap-1 rounded-md bg-white/10 text-sm font-semibold text-white">
      <Plus className="size-5" aria-hidden="true" />
      Add
    </span>
  );
}

/** The net's label: what the names on court make this match. */
function NetChip({ isDoubles }: { isDoubles: boolean }) {
  const Icon = isDoubles ? Users : User;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-semibold text-foreground">
        <Icon className="size-3.5" aria-hidden="true" />
        {isDoubles ? 'Doubles' : 'Singles'}
      </span>
    </div>
  );
}

/** Squash has one shared court, so each half of it is a player's box: the
 *  near player (A) on the left, or the top once the court is turned. */
function SquashHalves({
  orientation,
  isEmpty,
}: {
  orientation: CourtOrientation;
  isEmpty: (zone: CourtZone) => boolean;
}) {
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 flex',
        orientation === 'landscape' && 'flex-col'
      )}
    >
      {(['A', 'B'] as const).map((side) => {
        const zone: CourtZone = { kind: 'half', side };
        return (
          <span
            key={side}
            data-zone={zoneKey(zone)}
            className="flex flex-1 items-center justify-center"
          >
            {isEmpty(zone) && (
              <span className="flex size-24 items-center justify-center">
                <AddPrompt />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
