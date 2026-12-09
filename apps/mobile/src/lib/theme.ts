/**
 * Light, dark or the phone's setting (the default, as on the web), from
 * `sb:theme`.
 *
 * Applied through React Native's Appearance, not only NativeWind:
 * react-native-css follows Appearance, so every class flips, and Appearance
 * also moves what UIKit draws (status bar, keyboard, alerts). Same arrangement
 * as dh-mono's apps/mobile. The picker is on the profile screen.
 */
import {
  DEFAULT_THEME,
  isThemeChoice,
  prefKeys,
  readPref,
  type ThemeChoice,
  usePref,
} from '@sb/app';
import { Appearance, useColorScheme } from 'react-native';

import { type Palette, palettes } from '@/theme/colors';
import { prefStore } from './storage';

const apply = (choice: ThemeChoice) =>
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);

// At import, so the first frame is already in the chosen scheme.
apply(readPref(prefStore, prefKeys.theme, DEFAULT_THEME, isThemeChoice));

/** The palette on screen now, for props that take a colour, not a class. */
export function useColors(): Palette {
  return palettes[useColorScheme() === 'light' ? 'light' : 'dark'];
}

/** The stored choice and a setter that stores and applies it. */
export function useThemeChoice(): [ThemeChoice, (next: ThemeChoice) => void] {
  const [choice, setChoice] = usePref(
    prefKeys.theme,
    DEFAULT_THEME,
    isThemeChoice
  );
  return [
    choice,
    (next) => {
      setChoice(next);
      apply(next);
    },
  ];
}
