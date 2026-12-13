import { getDeviceId } from '@/lib/device-id';
import { createSyncClient } from '@sb/sync';
import { createIdbStore } from '@sb/sync/idb';
import { broadcastChannelFactory, browserConnectivity } from '@sb/sync/web';
import { createNativeConnectivity } from '@/app/native-shell';
import { toast } from '@/components/ui/toast';
import { isNative } from '@/lib/native';
import { queryClient } from './query-client';
import { queryKeys } from './query-keys';
import { supabase } from './supabase';

/**
 * The app's one sync client: event logs, match rows, dynamic bindings and the
 * sync status. Module-level so code outside React (the claim on sign-in)
 * shares it with the SyncProvider in the root route.
 */
export const syncClient = createSyncClient({
  supabase,
  store: createIdbStore(),
  deviceId: getDeviceId(),
  channelFactory: broadcastChannelFactory,
  // The Android WebView's navigator.onLine is wrong in aeroplane mode.
  connectivity: isNative ? createNativeConnectivity() : browserConnectivity,
  // A match started offline is on the server now: history, the club's page
  // and the list of those still waiting are read again.
  onMatchSent: () => {
    for (const queryKey of [
      queryKeys.matches.all,
      queryKeys.clubs.all,
      queryKeys.device.queuedMatches(),
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
    // The history lists are read now even when they aren't on screen: the
    // device is online, and the copy kept for offline should list the
    // match it has just sent.
    for (const queryKey of [
      queryKeys.matches.device(),
      [...queryKeys.matches.all, 'owned'],
    ]) {
      void queryClient.refetchQueries({ queryKey, type: 'inactive' });
    }
  },
  // One toast per reason, however many matches wait.
  onMatchStuck: (_matchId, problem) => {
    if (problem === 'signed-out') {
      toast('Sign in to save your matches', {
        id: 'queued-signed-out',
        description:
          'Matches you started offline wait on this device until you sign in again.',
        duration: 10_000,
      });
    } else {
      toast.error("A match started offline couldn't be saved online", {
        id: 'queued-refused',
        description:
          'It stays on this device with its score. Check that you still run the club it was played in.',
        duration: 10_000,
      });
    }
  },
});
