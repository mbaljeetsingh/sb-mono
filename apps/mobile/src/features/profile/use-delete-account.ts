import { clearLocalMatch } from '@sb/sync';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { toast } from '@/components/toast';
import { deleteMyAccount } from '@/data/account';
import { authErrorMessage, signOut } from '@/lib/auth';
import { prefs, syncStore } from '@/lib/storage';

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
      await Promise.all(
        matchIds.map((id) =>
          clearLocalMatch(syncStore, id).catch(() => undefined)
        )
      );
      prefs.remove('sb:recent-players');
      prefs.remove('sb:last-format');
      await signOut();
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
