/**
 * Light, dark (the default) or the phone's setting, from `sb:theme`.
 *
 * Applied through React Native's Appearance, not only NativeWind:
 * react-native-css follows Appearance, so every class flips, and Appearance
 * also moves what UIKit draws (status bar, keyboard, alerts). Same arrangement
 * as dh-mono's apps/mobile. The picker is on the profile screen.
 */
import { Appearance, useColorScheme } from 'react-native';
import { useMMKVString } from 'react-native-mmkv';

import { type Palette, palettes } from '@/theme/colors';
import { THEME_KEY, parseThemeChoice, type ThemeChoice } from './theme-choice';
import { prefs } from './storage';

const apply = (choice: ThemeChoice) =>
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);

// At import, so the first frame is already in the chosen scheme.
apply(parseThemeChoice(prefs.getString(THEME_KEY)));

/** The palette on screen now, for props that take a colour, not a class. */
export function useColors(): Palette {
  return palettes[useColorScheme() === 'light' ? 'light' : 'dark'];
}

/** The stored choice and a setter that stores and applies it. */
export function useThemeChoice(): [ThemeChoice, (next: ThemeChoice) => void] {
  const [raw, setRaw] = useMMKVString(THEME_KEY, prefs);
  return [
    parseThemeChoice(raw),
    (next) => {
      setRaw(JSON.stringify(next));
      apply(next);
    },
  ];
}
