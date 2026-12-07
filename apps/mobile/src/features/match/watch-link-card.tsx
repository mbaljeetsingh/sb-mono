import { Copy, Share2 } from 'lucide-react-native';
import { View } from 'react-native';

import { QrCode } from '@/components/qr-code';
import { Text } from '@/components/ui/text';
import { bareUrl } from '@/lib/match-links';
import { RowAction } from './sheet-row';
import { copyLink, shareLink } from './share-link';

/** The watch link: a QR a spectator scans, the link, Copy and Share. */
export function WatchLinkCard({ url, title }: { url: string; title: string }) {
  return (
    <View className="flex-row items-center gap-4 rounded-2xl bg-muted/60 p-3">
      <QrCode value={url} size={92} label="Watch link QR code" />
      <View className="min-w-0 flex-1 gap-1">
        <Text className="text-base font-semibold">Watch link</Text>
        <Text className="text-sm text-muted-foreground">
          Anyone with it sees the live score.
        </Text>
        <Text numberOfLines={1} selectable className="font-medium">
          {bareUrl(url)}
        </Text>
        <View className="mt-1 flex-row gap-2">
          <RowAction
            label="Copy"
            icon={Copy}
            accessibilityLabel="Copy watch link"
            onPress={() => void copyLink(url, 'Watch link')}
          />
          <RowAction
            label="Share"
            icon={Share2}
            accessibilityLabel="Share watch link"
            onPress={() => void shareLink(url, title)}
          />
        </View>
      </View>
    </View>
  );
}
