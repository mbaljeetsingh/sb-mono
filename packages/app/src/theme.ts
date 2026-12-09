/** The app theme (`sb:theme`). */
export type ThemeChoice = 'light' | 'dark' | 'system';

export const THEME_CHOICES: readonly ThemeChoice[] = [
  'light',
  'dark',
  'system',
];

/** Follow the device until someone picks, on the web and in the app. */
export const DEFAULT_THEME: ThemeChoice = 'system';

export const isThemeChoice = (v: unknown): v is ThemeChoice =>
  v === 'light' || v === 'dark' || v === 'system';
