import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { toast } from '@/components/ui/toast';
import type { CourtZone } from '@/features/court/court-types';
import { writeStorage } from '@/hooks/use-local-storage';
import type { useRecentPlayers } from '@/hooks/use-recent-players';
import { LAST_FORMAT_KEY, toStoredFormat } from '@/lib/new-match-format';
import type { NewMatchValues, Slot } from './new-match-form';
import { doublesFor, isInPlay, slotForZone } from './setup-slots';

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
  const [isDoubles, players] = useWatch({
    control,
    name: ['isDoubles', 'players'],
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
    open: (zone: CourtZone, anchor: HTMLElement | null) =>
      setEditing({ slot: slotForZone(zone), zone, anchor }),
    close: () => setEditing(null),
    /** The name the picker starts from: the player standing there, if any. */
    currentName: (slot: Slot) =>
      isInPlay(slot, isDoubles) ? players[slot].trim() : '',
    place: setName,
    clear: (slot: Slot) => setName(slot, ''),
    // Undo rather than a confirm: a slow tap can read as a long-press.
    forget: (name: string) => {
      const snapshot = recent.remove(name);
      toast(`Removed ${name}`, {
        action: { label: 'Undo', onAction: () => recent.restore(snapshot) },
      });
    },
  };
}

export type SetupPlayers = ReturnType<typeof useSetupPlayers>;
