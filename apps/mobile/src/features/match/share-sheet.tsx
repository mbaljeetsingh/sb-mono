import { Copy, Share2, Tv } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { QrCode } from '@/components/qr-code';
import { Sheet } from '@/components/sheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { bareUrl, matchLinks } from '@/lib/match-links';
import { RowAction } from './sheet-row';
import { copyLink, shareLink } from './share-link';

/** Share, beside the match sheet's Close, and the sheet it opens: the watch
 *  link with its QR, Copy, the share sheet, and the TV scoreboard on this
 *  phone. The link only watches; scoring needs a key. */
export function ShareButton({
  matchId,
  title,
}: {
  matchId: string;
  /** "Asha v Bina", for the share sheet. */
  title: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const urls = matchLinks(matchId);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Share"
        onPress={() => setOpen(true)}
        className="size-11 items-center justify-center rounded-2xl bg-secondary active:opacity-80"
      >
        <Icon as={Share2} size={20} />
      </Pressable>
      <Sheet
        isOpen={isOpen}
        onClose={() => setOpen(false)}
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
          <RowAction
            label="Open on this screen"
            icon={Tv}
            className="w-full"
            onPress={() => void Linking.openURL(urls.scoreboard)}
          />
        </View>
      </Sheet>
    </>
  );
}
