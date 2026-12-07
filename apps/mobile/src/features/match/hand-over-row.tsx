import { RefreshCw, Smartphone } from 'lucide-react-native';
import { Alert } from 'react-native';

import { toast } from '@/components/toast';
import type { QrTarget } from './qr-sheet';
import { SheetRow, TextAction } from './sheet-row';
import { useScoringLink } from './use-scoring-link';

/** Hand scoring to a second phone: its QR opens this match's court there. */
export function HandOverRow({
  matchId,
  onShowQr,
}: {
  matchId: string;
  onShowQr: (target: QrTarget) => void;
}) {
  const link = useScoringLink(matchId);

  const showQr = async () => {
    try {
      onShowQr({
        url: await link.ensureLink(),
        title: 'Score from another phone',
        description: link.isOwner
          ? 'Scan with the phone that should score. Anyone with this link can score; regenerate it to revoke it.'
          : 'Scan with the phone that should score.',
        isSensitive: true,
      });
    } catch (error: unknown) {
      console.warn('[hand-over] token', error);
      toast("Couldn't create the scoring link");
    }
  };

  // Rotating kicks any co-scorer mid-rally, so it's confirmed first.
  const confirmRotate = () =>
    Alert.alert(
      'Regenerate the scoring link?',
      'Anyone using the old link is sent to the scoreboard within a second. Share the new link with whoever should keep scoring.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Regenerate',
          onPress: () => {
            link
              .rotate()
              .then(() =>
                toast('New scoring link generated. Old links are revoked.')
              )
              .catch((error: unknown) => {
                console.warn('[hand-over] rotate', error);
                toast("Couldn't regenerate the scoring link");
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
      {link.canRotate ? (
        <TextAction
          icon={RefreshCw}
          label="Regenerate the link (revokes the old one)"
          onPress={confirmRotate}
        />
      ) : null}
    </SheetRow>
  );
}
