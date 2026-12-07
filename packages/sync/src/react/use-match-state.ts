import {
  type RacquetConfig,
  type RacquetPresetEntry,
  type RacquetState,
  getPreset,
} from '@sb/engine';
import { useMemo } from 'react';
import { matchConfig } from '../match-row/derive';
import {
  type UseEventLogOptions,
  type UseEventLogResult,
  useEventLog,
} from './use-event-log';
import { useMatchRow } from './use-match-row';

export type UseMatchStateResult = UseEventLogResult & {
  state: RacquetState;
  config: RacquetConfig;
  preset: RacquetPresetEntry;
  /** Events reconciled AND the match row (preset, doubles) loaded — until
   *  both, the score would be reduced with default rules. */
  loaded: boolean;
};

/**
 * The match's events reduced by the engine with the row's preset, match
 * length and doubles flag. Read-only surfaces must never write: no
 * auto-bootstrap of match.start lives here (only /control does that, after
 * `loaded`).
 */
export function useMatchState(
  matchId: string | null | undefined,
  options: UseEventLogOptions = {}
): UseMatchStateResult {
  const log = useEventLog(matchId, options);
  const { format, meta, loaded: rowLoaded } = useMatchRow(matchId);
  const preset = useMemo(() => getPreset(format.preset), [format.preset]);
  const config = useMemo(
    () => matchConfig(format, meta.isDoubles),
    [format, meta.isDoubles]
  );
  const state = useMemo(
    () => preset.reducer([...log.events], config),
    [preset, log.events, config]
  );
  return { ...log, state, config, preset, loaded: log.loaded && rowLoaded };
}
