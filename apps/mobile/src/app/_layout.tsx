import '../global.css';
// Applies the saved (or default system) scheme at import, before the first frame.
import '@/lib/theme';

import { PlatformProvider } from '@sb/app';
import { SyncProvider } from '@sb/sync/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { Toaster } from '@/components/toast';
import { queryClient } from '@/data/query-client';
import { syncClient } from '@/data/sync';
import { nativePlatform } from '@/lib/platform';
import { useColors } from '@/lib/theme';
import { initAuth } from '@/stores/auth';

// The stored session is read at launch, not when a screen first asks.
void initAuth();

export default function RootLayout() {
  const scheme = useColorScheme();
  const colors = useColors();
  const navTheme = scheme === 'light' ? DefaultTheme : DarkTheme;

  return (
    <SyncProvider client={syncClient}>
      <QueryClientProvider client={queryClient}>
        <PlatformProvider platform={nativePlatform}>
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
          </ThemeProvider>
        </PlatformProvider>
      </QueryClientProvider>
    </SyncProvider>
  );
}
