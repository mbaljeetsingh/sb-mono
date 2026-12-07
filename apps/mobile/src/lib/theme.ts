/**
 * Light, dark (the default) or the phone's setting, from `sb:theme`.
 *
 * Applied through React Native's Appearance, not only NativeWind:
 * react-native-css follows Appearance, so every class flips, and Appearance
 * also moves what UIKit draws (status bar, keyboard, alerts). Same arrangement
 * as dh-mono's apps/mobile. No picker yet: the redesign brings one.
 */
import { Appearance, useColorScheme } from 'react-native';

import { type Palette, palettes } from '@/theme/colors';
import { THEME_KEY, parseThemeChoice } from './theme-choice';
import { prefs } from './storage';

// At import, so the first frame is already in the chosen scheme.
const choice = parseThemeChoice(prefs.getString(THEME_KEY));
Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);

/** The palette on screen now, for props that take a colour, not a class. */
export function useColors(): Palette {
  return palettes[useColorScheme() === 'light' ? 'light' : 'dark'];
}
