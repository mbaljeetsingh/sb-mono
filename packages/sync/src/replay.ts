// Replay: the score as it stood at a moment, for a match's video.

import { type RacquetConfig, type RacquetState, getPreset } from '@sb/engine';
import type { MatchEvent } from './types';

/** Events visible at `atMs` (absolute ms). The first event is always kept —
 *  the reducer needs its match.start anchor — so a frame before the first
 *  point still renders a sane 0–0. */
export const eventsAt = (
  events: readonly MatchEvent[],
  atMs: number
): MatchEvent[] => events.filter((e, i) => i === 0 || e.ts <= atMs);

/** Engine state at `atMs`, reduced with the match's preset and config. */
export const replayStateAt = (
  events: readonly MatchEvent[],
  preset: string,
  config: RacquetConfig,
  atMs: number
): RacquetState => getPreset(preset).reducer(eventsAt(events, atMs), config);
