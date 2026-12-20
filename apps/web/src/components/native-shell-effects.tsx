import { useEffect } from 'react';
import { useTheme } from '@/components/theme-provider';
import { settleBundle } from '@/app/live-update';
import { hideSplashScreen, setSystemBarsTheme } from '@/app/native-shell';

/** Splash and status-bar glue for the Capacitor shell; inert on the web. */
export function NativeShellEffects() {
  const { resolvedTheme } = useTheme();

  // The splash stays up while a downloaded update is switched in.
  useEffect(() => {
    void settleBundle().then((isSwitching) => {
      if (!isSwitching) void hideSplashScreen();
    });
  }, []);

  useEffect(() => {
    void setSystemBarsTheme(resolvedTheme);
  }, [resolvedTheme]);

  return null;
}
