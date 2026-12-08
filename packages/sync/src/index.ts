// @sb/sync — local-first match data. Framework-free core; React bindings in
// '@sb/sync/react', browser adapters in '@sb/sync/web' and '@sb/sync/idb'.
// See packages/sync/README.md.

export type {
  Connectivity,
  CrossTabChannel,
  CrossTabChannelFactory,
  KeyValueStore,
  Listener,
  MatchEvent,
  NewMatchEvent,
  ReadableStore,
} from './types';

export {
  createSyncClient,
  type SyncClient,
  type SyncClientOptions,
} from './client';
export {
  createEventLog,
  POINT_DEDUP_WINDOW_MS,
  SYNC_RETRY_INTERVAL_MS,
  type EventLog,
  type EventLogOptions,
  type EventLogSnapshot,
} from './event-log';
export {
  createSyncStatus,
  type SyncStatusSnapshot,
  type SyncStatusStore,
} from './sync-status';
export {
  createMatchRowStore,
  MatchUpdateError,
  type MatchRowSnapshot,
  type MatchRole,
  type MatchRowStatus,
  type MatchRowStore,
  type MatchRowStoreOptions,
} from './match-row/store';
export {
  DEFAULT_OVERLAY_THEME,
  DEFAULT_PRESET,
  DEFAULT_SCOREBOARD_THEME,
  isPresetId,
  matchConfig,
  type ActiveScorer,
  type MatchFormat,
  type MatchMeta,
  type PlayerNames,
  type TeamNames,
  type ThemeChoice,
} from './match-row/derive';
export { resolveWriteAccess, type WriteAccess } from './match-row/access';
export {
  displayNames,
  presetLabel,
  seriesLabel,
  titleCase,
} from './match-row/display';
export {
  createDynamicBinding,
  type DynamicBindingSnapshot,
  type DynamicBindingStore,
} from './dynamic-binding';
export { eventsAt, loadReplayEvents, replayStateAt } from './replay';
export {
  claimAnonymousMatches,
  clearLocalMatch,
  createMatch,
  deleteMatch,
  listScoredMatchIds,
  markCreated,
} from './local-matches';
export { createRegistry, type Lifecycle, type Registry } from './registry';
export { createMemoryStore } from './storage/memory';
export { storageKeys } from './storage/keys';
export {
  isTerminalError,
  type MatchRowInsert,
  type SyncSupabaseClient,
} from './remote/client';

// Conventions both apps share: the URLs a match is shared by, and the
// device-local recent-players list behind setup's name picker.
export { dynamicUrls, matchUrls, type MatchUrls } from './match-urls';
export { fetchMatchSummaries } from './match-summaries';
export { formatRelativeTime } from './relative-time';
export {
  addRecentNames,
  isNameList,
  namesInPlay,
  normalizeNames,
  POINTER_SLOP_PX,
  RECENT_PLAYERS_CAP,
  removeName,
  suggestNames,
} from './recent-players';
export {
  bestOfOptions,
  type FormatChoice,
  formatForSport,
  gamesToWinOf,
  LAST_FORMAT_KEY,
  seedFormat,
  type SportId,
  type StoredFormat,
  toStoredFormat,
} from './last-format';
export { handOpeningServe, takeOpeningServe } from './opening-serve';
