import type { AnyRouter } from '@tanstack/react-router';
import { deepLinkRoute, isNative } from './native';

/**
 * Native-shell glue (apps/mobile-native); a no-op on web.
 *
 * Deep links: a control / scoreboard URL tapped in Messages, Mail or a QR scan
 * opens the installed app and arrives as `appUrlOpen`. Registered at boot,
 * not on mount, so a cold-start link isn't missed; `getLaunchUrl()` backs
 * that up, and `lastUrl` stops a second navigation to a link already taken.
 */
export function initNativeShell(router: AnyRouter) {
  if (!isNative) return;

  let lastUrl = '';
  const open = (url: string | undefined) => {
    const route = url ? deepLinkRoute(url) : null;
    if (!url || !route) return;
    lastUrl = url;
    void router.navigate({ href: route });
  };

  void import('@capacitor/app')
    .then(async ({ App }) => {
      await App.addListener('appUrlOpen', ({ url }) => open(url));
      const launch = (await App.getLaunchUrl())?.url;
      if (launch !== lastUrl) open(launch);
    })
    .catch((error: unknown) => console.warn('deep links:', error));
}

/**
 * capacitor.config.ts sets `launchAutoHide: false`: the WebView has nothing
 * to paint until the bundle mounts, and a fixed timer would drop a slow cold
 * start onto a blank page. Call once the app has rendered.
 */
export async function hideSplashScreen() {
  if (!isNative) return;
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();
  } catch {
    // Plugin absent: launchAutoHide only applies where it exists.
  }
}

/**
 * The WebView runs edge to edge, so status-bar icons sit on the app's own
 * background and must follow the painted theme, including the light theme
 * the broadcast surfaces force.
 */
export async function setSystemBarsTheme(theme: 'light' | 'dark') {
  if (!isNative) return;
  try {
    const { SystemBars, SystemBarsStyle } = await import('@capacitor/core');
    // Dark style means light icons, for a dark background.
    await SystemBars.setStyle({
      style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
    });
  } catch (error: unknown) {
    console.warn('system bars:', error);
  }
}
