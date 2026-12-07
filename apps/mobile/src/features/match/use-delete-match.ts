import { useSyncClient } from '@sb/sync/react';
import { Alert } from 'react-native';

import { toast } from '@/components/toast';
import { prefs } from '@/lib/storage';

/**
 * Confirm, then delete a match: its row (events cascade), this device's copy
 * and its screen prefs. The native alert is the confirmation, as the web's
 * alert dialog is.
 */
export function useDeleteMatch() {
  const client = useSyncClient();
  return (matchId: string, label: string | undefined, onDeleted?: () => void) =>
    Alert.alert(
      'Delete this match?',
      `${label ? `${label}: ` : ''}This permanently removes the match and all its scoring history. Anyone watching the overlay will lose their view. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete match',
          style: 'destructive',
          onPress: () => {
            client
              .deleteMatch(matchId)
              .then(() => {
                prefs.remove(`sb:control-sides-swapped:${matchId}`);
                prefs.remove(`sb:toss-seen:${matchId}`);
                toast('Match deleted');
                onDeleted?.();
              })
              .catch((error: unknown) => {
                console.warn('[delete-match]', error);
                toast("Couldn't delete the match");
              });
          },
        },
      ]
    );
}
