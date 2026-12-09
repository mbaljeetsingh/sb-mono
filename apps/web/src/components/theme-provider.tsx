import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import {
  DEFAULT_THEME,
  isThemeChoice,
  prefKeys,
  type ThemeChoice,
} from '@sb/app';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { useMediaQuery } from '@/hooks/use-media-query';

export type Theme = ThemeChoice;
export type ResolvedTheme = 'light' | 'dark';

type ThemeContextValue = {
  /** The user's preference. */
  theme: Theme;
  /** What is painted: the preference, the OS setting, or a forced theme. */
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Light / dark / system, stored in `sb:theme`. `forcedTheme` overrides the
 * preference without changing it: broadcast surfaces render light so the
 * operator's dark mode never tints an OBS feed or a venue TV. lib/theme-script.ts
 * applies the same rules before React mounts, so there is no flash.
 */
export function ThemeProvider({
  children,
  forcedTheme,
}: {
  children: ReactNode;
  forcedTheme?: ResolvedTheme;
}) {
  const [theme, setTheme] = useLocalStorage<Theme>(
    prefKeys.theme,
    DEFAULT_THEME,
    isThemeChoice
  );
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const resolvedTheme: ResolvedTheme =
    forcedTheme ??
    (theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme);

  const isFirstPaint = useRef(true);
  useLayoutEffect(() => {
    const root = document.documentElement;
    // Swap instantly rather than smearing every color through its transition.
    const restore = isFirstPaint.current ? undefined : suppressTransitions();
    isFirstPaint.current = false;
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedTheme);
    root.style.colorScheme = resolvedTheme;
    restore?.();
  }, [resolvedTheme]);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}

function suppressTransitions() {
  const style = document.createElement('style');
  style.textContent = '*,*::before,*::after{transition:none!important}';
  document.head.appendChild(style);
  return () => {
    window.getComputedStyle(document.body);
    requestAnimationFrame(() => requestAnimationFrame(() => style.remove()));
  };
}
