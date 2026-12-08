import { LAST_FORMAT_KEY, toStoredFormat } from '@sb/sync';
import {
  type CourtZone,
  doublesFor,
  isInPlay,
  slotForZone,
  swapEnds,
  zoneForSlot,
} from '@sb/court';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { toast } from '@/components/ui/toast';
import { writeStorage } from '@/hooks/use-local-storage';
import type { useRecentPlayers } from '@/hooks/use-recent-players';
import type { NewMatchValues, Slot } from './new-match-form';

export type Editing = {
  slot: Slot;
  zone: CourtZone;
  anchor: HTMLElement | null;
};

/**
 * Who stands where on the setup court, and the name picker's target. Placing
 * or removing a player re-derives singles or doubles from the names on court.
 */
export function useSetupPlayers(recent: ReturnType<typeof useRecentPlayers>) {
  const { control, getValues, setValue } = useFormContext<NewMatchValues>();
  const [sport, isDoubles, players, firstServer] = useWatch({
    control,
    name: ['sport', 'isDoubles', 'players', 'firstServer'],
  });
  const [editing, setEditing] = useState<Editing | null>(null);

  const syncDoubles = () => {
    const next = doublesFor(getValues('sport'), getValues('players'));
    if (next === getValues('isDoubles')) return;
    setValue('isDoubles', next, { shouldValidate: true });
    writeStorage(LAST_FORMAT_KEY, toStoredFormat(getValues()));
  };

  const setName = (slot: Slot, name: string) => {
    setValue(`players.${slot}`, name.trim(), { shouldValidate: true });
    syncDoubles();
    setEditing(null);
  };

  return {
    isDoubles,
    players,
    editing,
    /** The slot a tap fills, given who is on court now. */
    slotAt: (zone: CourtZone) => slotForZone(zone, players, isDoubles),
    /** A box of an empty side edits that side's first player, drawn in its
     *  singles opening court, so the picker points there. */
    open: (
      zone: CourtZone,
      anchorFor: (zone: CourtZone) => HTMLElement | null
    ) => {
      const slot = slotForZone(zone, players, isDoubles);
      const at = zone.kind === 'box' ? zoneForSlot(slot) : zone;
      setEditing({ slot, zone: at, anchor: anchorFor(at) });
    },
    close: () => setEditing(null),
    /** The name the picker starts from: the player standing there, if any. */
    currentName: (slot: Slot) =>
      isInPlay(slot, isDoubles) ? players[slot].trim() : '',
    place: setName,
    clear: (slot: Slot) => setName(slot, ''),
    firstServer,
    /** Offered once a name is on court. */
    hasNames: Object.values(players).some((name) => name.trim()),
    /** Squash has no ends. */
    hasEnds: sport !== 'squash',
    switchServer: () =>
      setValue('firstServer', firstServer === 'A' ? 'B' : 'A'),
    changeEnds: () => {
      setValue('players', swapEnds(getValues('players')), {
        shouldValidate: true,
      });
      syncDoubles();
    },
    // Undo rather than a confirm: an × is easy to hit by mistake.
    forget: (name: string) => {
      const snapshot = recent.remove(name);
      toast(`Removed ${name}`, {
        action: { label: 'Undo', onAction: () => recent.restore(snapshot) },
      });
    },
  };
}

export type SetupPlayers = ReturnType<typeof useSetupPlayers>;
