import type { MatchRowSnapshot } from './store';

// Who may do what with this match. The match id only lets you watch; writing
// takes the owner role (signed-in owner, or the owner key on the device that
// created the match) or the scorer role (the hand-over key, until the match
// ends). This is a UI gate; the server's functions enforce the real rules.

export type WriteAccess = {
  isOwner: boolean;
  /** No account owns the match (UI copy: "sign in to keep it"). */
  isAnonMatch: boolean;
  /** Holds a scorer key the server accepted. A reset flips it false on
   *  every open co-scorer device. */
  isScorer: boolean;
  /**
   * Optimistic until the row and the role are in (don't bounce the scorer
   * before they load). Owners may score past match end (corrections); scorer
   * keys may not. A deleted row denies everyone.
   */
  canScore: boolean;
  /** Names, format, looks, delete, the hand-over QR. */
  canEditMatch: boolean;
  /** The key to send with event writes; null for a signed-in owner without
   *  one (direct writes) and for viewers. */
  writeToken: string | null;
};

export const resolveWriteAccess = (snapshot: MatchRowSnapshot): WriteAccess => {
  const { loaded, row, deleted, isEnded, role, isRoleKnown, key } = snapshot;
  const isOwner = role === 'owner';
  const isScorer = role === 'scorer';
  const canScore = deleted
    ? false
    : !loaded || !isRoleKnown
      ? true
      : isOwner || (isScorer && !isEnded);
  return {
    isOwner,
    isAnonMatch: loaded && (row?.owner_id ?? null) === null,
    isScorer,
    canScore,
    canEditMatch: isOwner,
    writeToken: key,
  };
};
