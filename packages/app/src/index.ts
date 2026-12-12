// @sb/app — the app's behaviour apart from its screens. React hooks and pure
// rules that apps/web runs, in the browser and in the Capacitor shell, behind
// the AppPlatform it provides. No DOM imports: those stay in the app.

export {
  type AppPlatform,
  type HapticKind,
  PlatformProvider,
  type ShareResult,
  type ToastKind,
  usePlatform,
} from './platform';
export {
  type Guard,
  isBoolean,
  isStringMap,
  parsePref,
  type PrefStore,
  readPref,
  writePref,
} from './prefs';
export { type SetPref, usePref, useStoredPref } from './use-pref';
export { matchPrefKeys, OPERATOR_PREFIXES, prefKeys } from './pref-keys';
export { clearDeviceData, forgetMatchPrefs } from './device-data';
export {
  DEFAULT_THEME,
  isThemeChoice,
  THEME_CHOICES,
  type ThemeChoice,
} from './theme';
export * from './layout-mode';
export { copyLink, shareLink } from './links';
export { useNow } from './use-now';
export { type RecentPlayers, useRecentPlayers } from './use-recent-players';
export { useCourtColors } from './use-court-colors';
export { type ControlPrefs, useControlPrefs } from './use-control-prefs';
export { type ControlMatch, useControlMatch } from './use-control-match';
export { type ControlActions, useControlActions } from './use-control-actions';
export { type MatchView, useMatchView } from './use-match-view';
export { useScoringLink } from './use-scoring-link';
export {
  type ChangeEmailValues,
  changeEmailSchema,
  type ForgotPasswordValues,
  forgotPasswordSchema,
  type SignInValues,
  signInSchema,
  type SignUpValues,
  signUpSchema,
  type UpdatePasswordValues,
  updatePasswordSchema,
} from './auth-schemas';
