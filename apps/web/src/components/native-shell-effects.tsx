import { useEffect } from 'react';
import { useTheme } from '@/components/theme-provider';
import { hideSplashScreen, setSystemBarsTheme } from '@/app/native-shell';

/** Splash and status-bar glue for the Capacitor shell; inert on the web. */
export function NativeShellEffects() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    void hideSplashScreen();
  }, []);

  useEffect(() => {
    void setSystemBarsTheme(resolvedTheme);
  }, [resolvedTheme]);

  return null;
}
