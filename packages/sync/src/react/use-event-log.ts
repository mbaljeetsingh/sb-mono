import { useCallback, useEffect } from 'react';
import type { EventLogSnapshot } from '../event-log';
import type { MatchEvent, NewMatchEvent } from '../types';
import { useSyncClient } from './provider';
import { useSharedStore } from './use-shared-store';

const IDLE: EventLogSnapshot = { events: [], loaded: false, pendingCount: 0 };

export type UseEventLogOptions = {
  /**
   * Co-scorer write token (`resolveWriteAccess(...).writeToken`). Leave
   * undefined on read-only surfaces: it doesn't reset a token another
   * component on the same match has set.
   */
  writeToken?: string | null;
};

export type UseEventLogResult = EventLogSnapshot & {
  append(event: NewMatchEvent): MatchEvent;
  replace(next: readonly MatchEvent[]): void;
  clear(): void;
};

const noMatch = () => {
  throw new Error('No match id: this event log is idle');
};

/** The live event log for a match (null → idle, empty, never loaded). */
export function useEventLog(
  matchId: string | null | undefined,
  { writeToken }: UseEventLogOptions = {}
): UseEventLogResult {
  const { eventLogs } = useSyncClient();
  const snapshot = useSharedStore(eventLogs, matchId, IDLE);

  useEffect(() => {
    if (matchId && writeToken !== undefined)
      eventLogs.get(matchId).setWriteToken(writeToken);
  }, [eventLogs, matchId, writeToken]);

  const append = useCallback(
    (event: NewMatchEvent) =>
      matchId ? eventLogs.get(matchId).append(event) : noMatch(),
    [eventLogs, matchId]
  );
  const replace = useCallback(
    (next: readonly MatchEvent[]) =>
      matchId ? eventLogs.get(matchId).replace(next) : noMatch(),
    [eventLogs, matchId]
  );
  const clear = useCallback(
    () => (matchId ? eventLogs.get(matchId).clear() : noMatch()),
    [eventLogs, matchId]
  );

  return { ...snapshot, append, replace, clear };
}
