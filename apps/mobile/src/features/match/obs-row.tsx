import { router } from 'expo-router';
import { Cast, Infinity as InfinityIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { env } from '@/env';
import { useAuthStore } from '@/stores/auth';
import { RowAction, SheetRow, TextAction } from './sheet-row';
import { copyLink } from './share-link';

/**
 * The per-match overlay URL to paste into OBS, then `children` (the look)
 * at full width. The permanent OBS URL that follows whichever match is on
 * air is managed on the web (OBS runs on a computer), so here it's the
 * sign-in pitch or a link there.
 */
export function ObsRow({
  overlayUrl,
  children,
}: {
  overlayUrl: string;
  children?: ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  return (
    <View className="gap-3 pb-3">
      <SheetRow
        icon={Cast}
        title="Stream (OBS)"
        hint="Paste into a browser source"
        isLast
        action={
          <RowAction
            label="Copy URL"
            accessibilityLabel="Copy overlay URL"
            onPress={() => void copyLink(overlayUrl, 'Overlay URL')}
          />
        }
      />
      {children}
      {user ? (
        <TextAction
          icon={InfinityIcon}
          label="Permanent OBS URLs: manage on the web"
          onPress={() => void Linking.openURL(`${env.publicOrigin}/profile`)}
        />
      ) : (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push('/auth/signin')}
          className="flex-row items-start gap-2 py-1 active:opacity-70"
        >
          <Icon
            as={InfinityIcon}
            size={16}
            className="mt-0.5 text-muted-foreground"
          />
          <Text className="flex-1 text-sm text-muted-foreground">
            Every match?{' '}
            <Text className="text-sm text-muted-foreground underline">
              Sign in for one permanent OBS URL
            </Text>
          </Text>
        </Pressable>
      )}
    </View>
  );
}
