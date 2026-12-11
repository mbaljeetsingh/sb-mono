import { getDeviceId } from '@/lib/device-id';
import { createSyncClient } from '@sb/sync';
import { createIdbStore } from '@sb/sync/idb';
import { broadcastChannelFactory, browserConnectivity } from '@sb/sync/web';
import { createNativeConnectivity } from '@/app/native-shell';
import { isNative } from '@/lib/native';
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
});
