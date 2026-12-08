import {
  type CourtZone,
  doublesFor,
  isInPlay,
  type Slot,
  slotForZone,
  swapEnds,
  zoneForSlot,
} from '@sb/court';
import type { Players, SideId } from '@sb/engine';
import {
  type FormatChoice,
  formatForSport,
  LAST_FORMAT_KEY,
  type SportId,
  seedFormat,
  toStoredFormat,
} from '@sb/sync';
import { useState } from 'react';

import { readPref, writePref } from '@/lib/prefs';
import type { RematchSetup } from './use-rematch';

// Setup's state: the format (sticky per device in `sb:last-format`, as on
// the web) and who stands where. Names on court decide singles or doubles;
// names are never remembered into the boxes, only offered by the picker.

const NO_PLAYERS: Players = { a1: '', a2: '', b1: '', b2: '' };
// oxlint-disable-next-line no-unused-vars -- a type guard names its parameter.
const isAnything = (_: unknown): _ is unknown => true;

export type Editing = { slot: Slot; zone: CourtZone };

/** `rematch`, once it arrives, replaces the court: same format, same
 *  players, ready to start. */
export function useSetup(rematch: RematchSetup | null = null) {
  const [format, setFormatState] = useState<FormatChoice>(() =>
    seedFormat(readPref(LAST_FORMAT_KEY, null, isAnything))
  );
  const [players, setPlayers] = useState<Players>(NO_PLAYERS);
  const [editing, setEditing] = useState<Editing | null>(null);
  // Who serves first; the near end (A) unless switched.
  const [firstServer, setFirstServer] = useState<SideId>('A');
  const [applied, setApplied] = useState<RematchSetup | null>(null);
  if (rematch && rematch !== applied) {
    setApplied(rematch);
    setFormatState(rematch.format);
    setPlayers(rematch.players);
    setFirstServer('A');
  }
  const isDoubles = doublesFor(format.sport, players);
  const hasNames = Object.values(players).some((name) => name.trim());

  const save = (next: FormatChoice, nextPlayers: Players) =>
    writePref(
      LAST_FORMAT_KEY,
      toStoredFormat({
        ...next,
        isDoubles: doublesFor(next.sport, nextPlayers),
      })
    );

  const setFormat = (patch: Partial<FormatChoice>) => {
    const next = { ...format, ...patch };
    setFormatState(next);
    save(next, players);
  };

  const setName = (slot: Slot, name: string) => {
    const next = { ...players, [slot]: name.trim() };
    setPlayers(next);
    save(format, next);
    setEditing(null);
  };

  return {
    format,
    players,
    isDoubles,
    editing,
    setFormat,
    /** A new sport brings its official format; names on court stay. */
    setSport: (sport: SportId) => setFormat(formatForSport(sport, false)),
    /** The slot a tap fills, given who is on court now. */
    slotAt: (zone: CourtZone) => slotForZone(zone, players, isDoubles),
    open: (zone: CourtZone) => {
      const slot = slotForZone(zone, players, isDoubles);
      setEditing({
        slot,
        zone: zone.kind === 'box' ? zoneForSlot(slot) : zone,
      });
    },
    close: () => setEditing(null),
    currentName: (slot: Slot) =>
      isInPlay(slot, isDoubles) ? players[slot].trim() : '',
    place: setName,
    clear: (slot: Slot) => setName(slot, ''),
    firstServer,
    /** Offered once a name is on court. */
    hasNames,
    switchServer: () => setFirstServer((side) => (side === 'A' ? 'B' : 'A')),
    /** Squash has no ends. */
    canChangeEnds: format.sport !== 'squash' && hasNames,
    /** The names swap ends; the near end keeps the first serve. */
    changeEnds: () => {
      const next = swapEnds(players);
      setPlayers(next);
      save(format, next);
    },
  };
}

export type Setup = ReturnType<typeof useSetup>;
