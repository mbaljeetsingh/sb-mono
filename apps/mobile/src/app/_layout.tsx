import '../global.css';
// Applies the saved (or default dark) scheme at import, before the first frame.
import '@/lib/theme';

import { SyncProvider } from '@sb/sync/react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { Toaster } from '@/components/toast';
import { ClaimOnSignIn } from '@/features/auth/claim-on-sign-in';
import { supabase } from '@/data/supabase';
import { nativeConnectivity } from '@/lib/connectivity';
import { deviceId } from '@/lib/device';
import { syncStore } from '@/lib/storage';
import { useColors } from '@/lib/theme';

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
        {/* Explicit, not "auto": a closing page sheet leaves iOS on dark text. */}
        <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
        <Stack
          screenOptions={{
            contentStyle: { backgroundColor: colors.background },
            headerShadowVisible: false,
          }}
        >
          {/* The court screens draw their own chrome, edge to edge. */}
          <Stack.Screen
            name="index"
            options={{ headerShown: false, title: 'Setup' }}
          />
          <Stack.Screen
            name="m/[id]/index"
            options={{ headerShown: false, title: 'Match' }}
          />
          <Stack.Screen
            name="m/[id]/control"
            options={{ headerShown: false }}
          />
          <Stack.Screen name="new" options={{ headerShown: false }} />
          <Stack.Screen name="history" options={{ title: 'History' }} />
          <Stack.Screen name="profile" options={{ title: 'Profile' }} />
          <Stack.Screen name="auth/signin" options={{ title: 'Sign in' }} />
          <Stack.Screen
            name="auth/signup"
            options={{ title: 'Create account' }}
          />
        </Stack>
        <Toaster />
        <ClaimOnSignIn />
      </ThemeProvider>
    </SyncProvider>
  );
}
