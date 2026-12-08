// The dynamic overlay's double buffer. Two fixed slots, so a promoted match
// keeps the instance that loaded it: the incoming match loads invisibly in the
// back slot, then crossfades over the one on air.

export type SlotName = 'a' | 'b';

export type OnAirSlots = {
  a: string | null;
  b: string | null;
  front: SlotName;
  /** The back slot is loading a newer binding. */
  pending: SlotName | null;
  /** The binding these slots answer to. */
  bound: string | null;
};

export type SlotAction =
  | { type: 'bind'; matchId: string | null }
  | { type: 'promote' }
  | { type: 'clear-back' };

export const EMPTY_SLOTS: OnAirSlots = {
  a: null,
  b: null,
  front: 'a',
  pending: null,
  bound: null,
};

export const backOf = (slot: SlotName): SlotName => (slot === 'a' ? 'b' : 'a');

export function onAirReducer(
  slots: OnAirSlots,
  action: SlotAction
): OnAirSlots {
  const back = backOf(slots.front);
  switch (action.type) {
    case 'bind': {
      const { matchId } = action;
      // Unbound: blank is the right failure on air, not a diagnostic.
      if (!matchId) return { ...EMPTY_SLOTS, front: slots.front };
      // Already on air, e.g. our own binding echoed back: drop the back buffer.
      if (matchId === slots[slots.front]) {
        return { ...slots, [back]: null, pending: null, bound: matchId };
      }
      return { ...slots, [back]: matchId, pending: back, bound: matchId };
    }
    case 'promote':
      return slots.pending
        ? { ...slots, front: slots.pending, pending: null }
        : slots;
    case 'clear-back':
      // A binding that landed during the fade owns the back slot now.
      return slots.pending ? slots : { ...slots, [back]: null };
  }
}
