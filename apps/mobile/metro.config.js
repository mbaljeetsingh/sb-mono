/**
 * Metro for the monorepo: Expo's default config, which since SDK 52 detects
 * the pnpm workspace and watches its root on its own, plus NativeWind.
 *
 * @sb/sync, @sb/engine and @sb/shared export their TypeScript source (no build
 * step); Metro transpiles them like app files because they sit inside that root.
 * NativeWind v5 needs no Babel preset: styling runs through Metro and the
 * react-native-css engine. (Same setup as dh-mono's apps/mobile.)
 */
const { getDefaultConfig } = require('expo/metro-config');
const { withNativewind } = require('nativewind/metro');

module.exports = withNativewind(getDefaultConfig(__dirname));
