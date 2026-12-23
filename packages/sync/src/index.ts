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
  isPresetId,
  matchConfig,
  type ActiveScorer,
  type MatchFormat,
  type MatchMeta,
  type PlayerNames,
  type RallyShots,
  type RallyShotsPatch,
  type TeamNames,
  type ThemeChoice,
} from './match-row/derive';
export { resolveWriteAccess, type WriteAccess } from './match-row/access';
export {
  type MetaDraft,
  metaDraft,
  metaFromDraft,
} from './match-row/meta-draft';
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
export { eventsAt, replayStateAt } from './replay';
export {
  claimAnonymousMatches,
  clearLocalMatch,
  deleteMatch,
  listScoredMatchIds,
  markCreated,
} from './local-matches';
export {
  type CreateOutcome,
  createMatchCreator,
  isCreatePending,
  rowFromInsert,
} from './pending-create';
export { createRegistry, type Lifecycle, type Registry } from './registry';
export { createMemoryStore } from './storage/memory';
export { storageKeys } from './storage/keys';
export {
  isTerminalError,
  type MatchRowInsert,
  type SyncSupabaseClient,
} from './remote/client';

// Conventions: the URLs a match is shared by, and the
// device-local recent-players list behind setup's name picker.
export { bareUrl, dynamicUrls, matchUrls, type MatchUrls } from './match-urls';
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

// Data read and written outside a live match: sports, setup's new
// match and rematch, the profile, account deletion, OBS link binding, and
// which device scores a match.
export {
  presetDisplayName,
  type SportMeta,
  SPORTS,
  sportIdFromPreset,
  sportLabel,
  toSportId,
} from './sports';
export {
  enteredNames,
  fetchRematchSource,
  type MatchDetails,
  missingSlots,
  NO_DETAILS,
  NO_PLAYERS,
  type NewMatchInput,
  readGamesToWin,
  type RematchSetup,
  REMATCH_COLUMNS,
  type RematchSource,
  rematchSetup,
  type Slot,
  slotsFor,
  summaryConfig,
  toMatchInsert,
} from './new-match';
export {
  type AppPermission,
  fetchMyPermissions,
  fetchProfile,
  updateProfile,
  type UserProfile,
} from './profile';
export {
  AVATARS_BUCKET,
  deleteMyAccount,
  listAvatarPaths,
  removeAvatars,
} from './account';
export {
  autoBindOnCreate,
  bindDynamicUrl,
  DYNAMIC_URL_COLUMNS,
  type DynamicUrl,
  fetchDynamicUrls,
} from './dynamic-urls';
export { claimMatchHere, isScoredHere } from './scored-here';
export { DEVICE_ID_KEY, loadDeviceId } from './device-id';
export {
  createMemoryStringKv,
  createStringKvStore,
  type StringKv,
} from './storage/string-kv';
export {
  fetchDeviceMatches,
  fetchOwnMatchPage,
  type HistoryClub,
  type HistoryScope,
  LIST_COLUMNS,
  MATCH_PAGE_SIZE,
  type MatchListRow,
  mergeHistory,
  mergeMatchLists,
} from './history';
export { watchDeviceClaims } from './device-claims';
