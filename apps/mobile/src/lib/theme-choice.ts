export type ThemeChoice = 'light' | 'dark' | 'system';

export const THEME_KEY = 'sb:theme';

/**
 * `sb:theme` as stored (JSON, like the web's key). Dark is the default, as on
 * the web: evening league play and dim halls are the common case. Anything
 * unreadable reads as the default.
 */
export const parseThemeChoice = (raw: string | undefined): ThemeChoice => {
  if (raw === undefined) return 'dark';
  try {
    const value: unknown = JSON.parse(raw);
    return value === 'light' || value === 'dark' || value === 'system'
      ? value
      : 'dark';
  } catch {
    return 'dark';
  }
};
