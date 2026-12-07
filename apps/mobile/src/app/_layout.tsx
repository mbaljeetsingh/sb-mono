import '../global.css';
// Applies the saved (or default dark) scheme at import, before the first frame.
import '@/lib/theme';

import { SyncProvider } from '@sb/sync/react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { supabase } from '@/data/supabase';
import { nativeConnectivity } from '@/lib/connectivity';
import { deviceId } from '@/lib/device';
import { useColors } from '@/lib/theme';
import { syncStore } from '@/lib/storage';

export default function RootLayout() {
  const scheme = useColorScheme();
  const colors = useColors();
  const navTheme = scheme === 'light' ? DefaultTheme : DarkTheme;

  return (
    // No channelFactory: a native app has no sibling tabs to mirror to.
    <SyncProvider
      supabase={supabase}
      store={syncStore}
      deviceId={deviceId}
      connectivity={nativeConnectivity}
    >
      <ThemeProvider
        value={{
          ...navTheme,
          colors: {
            ...navTheme.colors,
            primary: colors.primary,
            background: colors.background,
            card: colors.background,
            text: colors.foreground,
            border: colors.border,
          },
        }}
      >
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Matches' }} />
          <Stack.Screen name="new" options={{ title: 'New match' }} />
          <Stack.Screen name="m/[id]/control" options={{ title: 'Score' }} />
        </Stack>
      </ThemeProvider>
    </SyncProvider>
  );
}
