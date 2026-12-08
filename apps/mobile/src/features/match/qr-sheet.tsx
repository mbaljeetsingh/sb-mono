import { Clipboard as ClipboardIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { QrCode } from '@/components/qr-code';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/ui/text';
import { RowAction } from './sheet-row';
import { copyLink } from './share-link';

export type QrTarget = {
  url: string;
  title: string;
  description?: string;
  /** Grants scoring: flagged so nobody casts it to a screen. */
  isSensitive?: boolean;
};

/** A large scannable code for one URL, with the URL and Copy beneath it. */
export function QrSheet({
  target,
  onClose,
}: {
  target: QrTarget | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      isOpen={target !== null}
      onClose={onClose}
      title={
        target ? (
          <View className="flex-row items-center gap-2">
            <Text className="text-xl font-bold" accessibilityRole="header">
              {target.title}
            </Text>
            {target.isSensitive && (
              <View className="rounded bg-warning-soft px-1.5 py-0.5">
                <Text className="text-[10px] font-bold tracking-wider text-warning uppercase">
                  Sensitive
                </Text>
              </View>
            )}
          </View>
        ) : undefined
      }
      description={target?.description}
    >
      {target && (
        <View className="items-center gap-4 pt-2">
          <QrCode
            value={target.url}
            size={240}
            label={`${target.title} QR code`}
          />
          <View className="w-full rounded-xl border border-border bg-background px-3 py-2">
            <Text
              selectable
              className="font-mono text-xs text-muted-foreground"
            >
              {target.url}
            </Text>
          </View>
          <View className="w-full">
            <RowAction
              label="Copy URL"
              icon={ClipboardIcon}
              onPress={() => void copyLink(target.url, `${target.title} URL`)}
            />
          </View>
        </View>
      )}
    </Sheet>
  );
}
