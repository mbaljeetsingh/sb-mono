import { Copy, RefreshCw, Smartphone } from 'lucide-react-native';
import { Alert, View } from 'react-native';

import { toast } from '@/components/toast';
import type { QrTarget } from './qr-sheet';
import { SheetRow, TextAction } from './sheet-row';
import { copyLink } from './share-link';
import { useScoringLink } from './use-scoring-link';

/** Hand scoring to a second phone: its QR carries the scorer key, the only
 *  link that lets someone else score. Owner only. */
export function HandOverRow({
  matchId,
  onShowQr,
}: {
  matchId: string;
  onShowQr: (target: QrTarget) => void;
}) {
  const link = useScoringLink(matchId);

  // The key is minted on first use, so both actions wait for it.
  const withLink = async (use: (url: string) => unknown) => {
    try {
      await use(await link.ensureLink());
    } catch (error: unknown) {
      console.warn('[hand-over] token', error);
      toast("Couldn't create the scoring link");
    }
  };
  const showQr = () =>
    withLink((url) =>
      onShowQr({
        url,
        title: 'Score from another phone',
        description:
          'Scan with the phone that should score. Anyone with this code can score until the match ends; reset it to revoke it.',
        isSensitive: true,
      })
    );

  // Resetting drops any co-scorer mid-rally, so it's confirmed first.
  const confirmReset = () =>
    Alert.alert(
      'Reset the scoring link?',
      'Anyone scoring with the old code drops to watching within a second. Show the new code to whoever should keep scoring.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          onPress: () => {
            link
              .reset()
              .then(() =>
                toast('Scoring link reset. Old codes no longer work.')
              )
              .catch((error: unknown) => {
                console.warn('[hand-over] reset', error);
                toast("Couldn't reset the scoring link");
              });
          },
        },
      ]
    );

  return (
    <SheetRow
      icon={Smartphone}
      title="Score from another phone"
      hint="Scan to hand over scoring"
      onPress={() => void showQr()}
      isLast
    >
      <View className="flex-row flex-wrap gap-x-4">
        <TextAction
          icon={Copy}
          label="Copy scorer link"
          onPress={() => void withLink((url) => copyLink(url, 'Scorer link'))}
        />
        <TextAction icon={RefreshCw} label="Reset" onPress={confirmReset} />
      </View>
    </SheetRow>
  );
}
