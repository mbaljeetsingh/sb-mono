import { clearDeviceData } from '@sb/app';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { toast } from '@/components/toast';
import { deleteMyAccount } from '@/data/account';
import { authErrorMessage, signOut } from '@/stores/auth';
import { prefStore, syncStore } from '@/lib/storage';

/**
 * Confirm, then delete the account (Apple and Play both require in-app
 * deletion): the server side, this device's copies of the deleted matches and
 * the saved player names. Other local logs stay, since anonymous matches
 * scored here may still hold unsynced points.
 */
export function useDeleteAccount() {
  const remove = async (userId: string) => {
    try {
      const matchIds = await deleteMyAccount(userId);
      await clearDeviceData(prefStore, syncStore, matchIds);
      // The server session went with the account: only clear this device.
      await signOut({ scope: 'local' });
      toast('Your account was deleted');
      router.replace('/');
    } catch (error: unknown) {
      Alert.alert("Couldn't delete your account", authErrorMessage(error));
    }
  };

  return (userId: string) =>
    Alert.alert(
      'Delete your account?',
      "This permanently deletes your account, your profile photo and every match you own, with their scores. Shared links for those matches stop working. Matches scored without signing in stay. This can't be undone.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: () => void remove(userId),
        },
      ]
    );
}
