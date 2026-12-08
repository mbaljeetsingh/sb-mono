import {
  type CourtOrientation,
  type CourtSeat,
  type CourtZone,
  courtNamesOf,
  openingSeat,
} from '@sb/court';
import type { SideId } from '@sb/engine';
import { Plus, User, Users } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Court } from '@/features/court/court';
import type { SportId } from '@/lib/sports';
import type { Setup } from './use-setup';

// The court as the players form: tap a service court (squash: a half) to
// place or change a player there through the name picker. Team A takes the
// near end; Switch server under the court picks who serves first.

// Squash serves from the left box here, so each plate sits in the half its
// taps open.
const seatFor = (server: SideId, isSquash: boolean): CourtSeat => {
  const seat = openingSeat(server);
  return isSquash ? { ...seat, serverCourt: 'left' } : seat;
};

export const describeZone = (zone: CourtZone, isSquash: boolean) => {
  const team = `Team ${zone.side}`;
  return zone.kind === 'half' || isSquash
    ? team
    : `${team}, ${zone.court} service court`;
};

export function SetupCourt({
  setup,
  sport,
  orientation,
  colorId,
}: {
  setup: Setup;
  sport: SportId;
  orientation: CourtOrientation;
  colorId?: string;
}) {
  const { isDoubles, players, editing } = setup;
  const isSquash = sport === 'squash';
  const isEmpty = (zone: CourtZone) => !setup.currentName(setup.slotAt(zone));
  const label = (zone: CourtZone) =>
    `${setup.currentName(setup.slotAt(zone)) || 'Add player'}, ${describeZone(zone, isSquash)}`;

  return (
    <View className="relative flex-1">
      <Court
        sport={sport}
        isDoubles={isDoubles}
        orientation={orientation}
        nearSide="A"
        mode="setup"
        seat={seatFor(setup.firstServer, isSquash)}
        names={courtNamesOf(isDoubles, players)}
        colorId={colorId}
        selectedZone={editing?.zone.kind === 'box' ? editing.zone : null}
        onZone={setup.open}
        zoneLabel={label}
        renderBox={(zone) =>
          isEmpty(zone) ? (
            <View
              pointerEvents="none"
              className="absolute inset-0 items-center justify-center"
            >
              <AddPrompt />
            </View>
          ) : null
        }
      />
      {isSquash ? (
        <SquashHalves orientation={orientation} isEmpty={isEmpty} />
      ) : (
        <NetChip isDoubles={isDoubles} />
      )}
    </View>
  );
}

function AddPrompt() {
  return (
    <View
      className="aspect-square w-[72%] max-w-28 items-center justify-center gap-1 rounded-md"
      style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
    >
      <Icon as={Plus} size={20} className="text-white" />
      <Text className="text-sm font-semibold text-white">Add</Text>
    </View>
  );
}

/** The net's label: what the names on court make this match. */
function NetChip({ isDoubles }: { isDoubles: boolean }) {
  return (
    <View
      pointerEvents="none"
      className="absolute inset-0 items-center justify-center"
    >
      <View className="h-8 flex-row items-center gap-1.5 rounded-full border border-border bg-background px-3">
        <Icon as={isDoubles ? Users : User} size={15} />
        <Text className="text-[13px] font-semibold">
          {isDoubles ? 'Doubles' : 'Singles'}
        </Text>
      </View>
    </View>
  );
}

/** Squash has one shared court, so each half is a player's: A on the left
 *  (the top once the court is turned). */
function SquashHalves({
  orientation,
  isEmpty,
}: {
  orientation: CourtOrientation;
  isEmpty: (zone: CourtZone) => boolean;
}) {
  return (
    <View
      pointerEvents="none"
      className={
        orientation === 'landscape'
          ? 'absolute inset-0 flex-col'
          : 'absolute inset-0 flex-row'
      }
    >
      {(['A', 'B'] as const).map((side) => (
        <View key={side} className="flex-1 items-center justify-center">
          {isEmpty({ kind: 'half', side }) && (
            <View className="size-24 items-center justify-center">
              <AddPrompt />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
