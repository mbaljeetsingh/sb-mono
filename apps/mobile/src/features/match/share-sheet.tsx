import { bareUrl } from '@sb/sync';
import { Copy, Share2 } from 'lucide-react-native';
import { View } from 'react-native';

import { QrCode } from '@/components/qr-code';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/ui/text';
import { matchLinks } from '@/lib/match-links';
import { RowAction } from './sheet-row';
import { copyLink, shareLink } from './share-link';

/** The watch link: its QR, Copy and the share sheet. The link only
 *  watches; scoring needs a key. */
export function ShareSheet({
  matchId,
  title,
  isOpen,
  onClose,
}: {
  matchId: string;
  /** "Asha v Bina", for the share sheet. */
  title: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  const urls = matchLinks(matchId);
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Share the live score"
      description="Anyone with this link can watch. Nobody can score with it."
    >
      <View className="items-center gap-4 pt-2">
        <QrCode value={urls.hub} size={200} label="Watch link QR code" />
        <View className="w-full rounded-xl bg-muted px-3 py-2.5">
          <Text numberOfLines={1} selectable className="font-medium">
            {bareUrl(urls.hub)}
          </Text>
        </View>
        <View className="w-full flex-row gap-2">
          <RowAction
            label="Copy"
            icon={Copy}
            accessibilityLabel="Copy watch link"
            className="flex-1"
            onPress={() => void copyLink(urls.hub, 'Watch link')}
          />
          <RowAction
            label="Share…"
            icon={Share2}
            accessibilityLabel="Share watch link"
            isPrimary
            className="flex-1"
            onPress={() => void shareLink(urls.hub, title)}
          />
        </View>
      </View>
    </Sheet>
  );
}
