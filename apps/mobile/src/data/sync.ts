import { createSyncClient } from '@sb/sync';

import { nativeConnectivity } from '@/lib/connectivity';
import { deviceId } from '@/lib/device';
import { syncStore } from '@/lib/storage';
import { supabase } from './supabase';

/**
 * The app's one sync client. Module-level, as on the web, so code outside
 * React (the claim on sign-in in the auth store) shares it with the
 * SyncProvider in the root layout. No channelFactory: a native app has no
 * sibling tabs to mirror to.
 */
export const syncClient = createSyncClient({
  supabase,
  store: syncStore,
  deviceId,
  connectivity: nativeConnectivity,
});
