import type { MatchRowStatus } from '@sb/sync';

// Who may score from this device, from the match row. Mirrors the web
// control's gates: write access, then the active-scorer slot (free or ours).
// A failed fetch reads as anonymous-open so a phone reopening a match on dead
// venue WiFi can still score (the server enforces the real rules), but the
// writes that assume a known row — seeding match.start, claiming the slot —
// wait for 'ready'. A missing match is never scored.

export type ScorerMode = 'unavailable' | 'score' | 'take-over' | 'view-only';

export type ScorerGateInput = {
  status: MatchRowStatus;
  canScore: boolean;
  /** `matches.active_scorer_device_id`: null while nobody holds the slot. */
  activeDeviceId: string | null;
  /** This device may score: the slot is free or ours. */
  isActive: boolean;
};

export type ScorerGate = {
  mode: ScorerMode;
  /** Scoring taps and undo are allowed. */
  canWrite: boolean;
  /** May write the opening match.start on an empty log. */
  canSeed: boolean;
  /** A write should also claim the slot: nobody holds it yet. */
  shouldClaim: boolean;
};

const blocked = (mode: ScorerMode): ScorerGate => ({
  mode,
  canWrite: false,
  canSeed: false,
  shouldClaim: false,
});

export function scorerGate({
  status,
  canScore,
  activeDeviceId,
  isActive,
}: ScorerGateInput): ScorerGate {
  if (status === 'loading' || status === 'missing')
    return blocked('unavailable');
  if (!canScore) return blocked('view-only');
  if (!isActive) return blocked('take-over');
  const isReady = status === 'ready';
  return {
    mode: 'score',
    canWrite: true,
    canSeed: isReady,
    shouldClaim: isReady && activeDeviceId === null,
  };
}
