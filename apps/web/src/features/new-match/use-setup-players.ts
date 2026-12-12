import { legalDoubles } from '@sb/engine';
import { LAST_FORMAT_KEY, toStoredFormat } from '@sb/sync';
import {
  type CourtZone,
  isInPlay,
  slotForZone,
  swapEnds,
  zoneForSlot,
} from '@sb/court';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { toast } from '@/components/ui/toast';
import { writeStorage } from '@/hooks/use-local-storage';
import type { RecentPlayers } from '@sb/app';
import type { NewMatchValues, Slot } from './new-match-form';

export type Editing = {
  slot: Slot;
  zone: CourtZone;
  anchor: HTMLElement | null;
};

/**
 * Who stands where on the setup court, and the name picker's target. Singles
 * or doubles is chosen in the rail: singles offers one box a side.
 */
export function useSetupPlayers(recent: RecentPlayers) {
  const { control, getValues, setValue } = useFormContext<NewMatchValues>();
  const [sport, isDoubles, players, firstServer] = useWatch({
    control,
    name: ['sport', 'isDoubles', 'players', 'firstServer'],
  });
  const [editing, setEditing] = useState<Editing | null>(null);

  const setName = (slot: Slot, name: string) => {
    setValue(`players.${slot}`, name.trim(), { shouldValidate: true });
    setEditing(null);
  };

  // In singles every box of a side is that side's one player.
  const slotAt = (zone: CourtZone): Slot =>
    isDoubles
      ? slotForZone(zone, players, true)
      : zone.side === 'A'
        ? 'a1'
        : 'b1';

  return {
    isDoubles,
    /** The rail's Singles or Doubles; singles takes the partners off. */
    setDoubles: (next: boolean) => {
      const value = legalDoubles(getValues('sport'), next);
      if (!value) {
        setValue('players.a2', '', { shouldValidate: true });
        setValue('players.b2', '', { shouldValidate: true });
      }
      setValue('isDoubles', value, { shouldValidate: true });
      setEditing(null);
      writeStorage(LAST_FORMAT_KEY, toStoredFormat(getValues()));
    },
    players,
    editing,
    /** The slot a tap fills, given who is on court now. */
    slotAt,
    /** A box of an empty side edits that side's first player, drawn in its
     *  singles opening court, so the picker points there. */
    open: (
      zone: CourtZone,
      anchorFor: (zone: CourtZone) => HTMLElement | null
    ) => {
      const slot = slotAt(zone);
      const at = zone.kind === 'box' ? zoneForSlot(slot) : zone;
      setEditing({ slot, zone: at, anchor: anchorFor(at) });
    },
    close: () => setEditing(null),
    /** The name the picker starts from: the player standing there, if any. */
    currentName: (slot: Slot) =>
      isInPlay(slot, isDoubles) ? players[slot].trim() : '',
    place: setName,
    clear: (slot: Slot) => setName(slot, ''),
    /** Every player off the court: others are playing now. */
    clearAll: () => {
      for (const slot of ['a1', 'a2', 'b1', 'b2'] as const) setName(slot, '');
    },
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
