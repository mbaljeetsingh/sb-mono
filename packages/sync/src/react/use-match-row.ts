import { useCallback, useEffect, useMemo } from 'react';
import { type WriteAccess, resolveWriteAccess } from '../match-row/access';
import {
  DEFAULT_FORMAT,
  DEFAULT_META,
  DEFAULT_THEME,
  NO_RALLY_SHOTS,
  scorerFromRow,
} from '../match-row/derive';
import type { MatchFormat, MatchMeta, ThemeChoice } from '../match-row/derive';
import { displayNames } from '../match-row/display';
import type { MatchRowSnapshot, MatchRowStore } from '../match-row/store';
import { useSyncClient } from './provider';
import { useSharedStore } from './use-shared-store';

const IDLE: MatchRowSnapshot = {
  status: 'loading',
  loaded: false,
  row: null,
  meta: DEFAULT_META,
  format: DEFAULT_FORMAT,
  theme: DEFAULT_THEME,
  rallyShots: NO_RALLY_SHOTS,
  scorer: scorerFromRow(null, ''),
  isEnded: false,
  startedAt: null,
  authUid: null,
  deleted: false,
  role: null,
  isRoleKnown: false,
  key: null,
};

export type UseMatchRowOptions = {
  /** The scorer key this tab was handed (`?wt=`, kept for the session). */
  presentedToken?: string | null;
};

export type UseMatchRowResult = MatchRowSnapshot & {
  access: WriteAccess;
  /** Trimmed, title-cased names for display. */
  names: ReturnType<typeof displayNames>;
  updateMeta(patch: Partial<MatchMeta>): Promise<void>;
  updateFormat(patch: Partial<MatchFormat>): Promise<void>;
  updateTheme(patch: Partial<ThemeChoice>): Promise<void>;
  setEnded(isEnded: boolean): Promise<void>;
  claimScoring(): Promise<boolean>;
  scorerKey(reset?: boolean): Promise<string>;
  refresh(): Promise<void>;
};

const idleError = () =>
  Promise.reject(new Error('No match id: this match row is idle'));

/** The live `matches` row for a match: meta, format, theme, active scorer,
 *  ended state, write access, and the column-scoped writers. */
export function useMatchRow(
  matchId: string | null | undefined,
  { presentedToken }: UseMatchRowOptions = {}
): UseMatchRowResult {
  const { matchRows, deviceId } = useSyncClient();
  const snapshot = useSharedStore(matchRows, matchId, IDLE);
  // Hand the store the key this tab was given; it asks the server about it.
  useEffect(() => {
    if (matchId && presentedToken)
      matchRows.get(matchId).presentKey(presentedToken);
  }, [matchRows, matchId, presentedToken]);
  const access = useMemo(() => resolveWriteAccess(snapshot), [snapshot]);
  const names = useMemo(() => displayNames(snapshot.meta), [snapshot.meta]);
  // The idle snapshot can't know this device; fix up its scorer view.
  const scorer = useMemo(
    () => (matchId ? snapshot.scorer : scorerFromRow(null, deviceId)),
    [matchId, snapshot.scorer, deviceId]
  );

  const call = useCallback(
    <R>(fn: (store: MatchRowStore) => Promise<R>): Promise<R> =>
      matchId ? fn(matchRows.get(matchId)) : idleError(),
    [matchRows, matchId]
  );

  return useMemo(
    () => ({
      ...snapshot,
      scorer,
      access,
      names,
      updateMeta: (patch) => call((s) => s.updateMeta(patch)),
      updateFormat: (patch) => call((s) => s.updateFormat(patch)),
      updateTheme: (patch) => call((s) => s.updateTheme(patch)),
      setEnded: (isEnded) => call((s) => s.setEnded(isEnded)),
      claimScoring: () => call((s) => s.claimScoring()),
      scorerKey: (reset) => call((s) => s.scorerKey(reset)),
      refresh: () => call((s) => s.refresh()),
    }),
    [snapshot, scorer, access, names, call]
  );
}
