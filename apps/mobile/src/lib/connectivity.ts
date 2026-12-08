/**
 * @sb/sync's Connectivity seam from expo-network. The event log reconciles
 * whenever this flips back to online.
 */
import type { Connectivity } from '@sb/sync';
import {
  type NetworkState,
  addNetworkStateListener,
  getNetworkStateAsync,
} from 'expo-network';

// Online until told otherwise: either flag can be unknown for a moment after
// launch, and a false "offline" only delays the first push.
let online = true;
const listeners = new Set<(isOnline: boolean) => void>();

const apply = (state: NetworkState) => {
  const next =
    state.isConnected !== false && state.isInternetReachable !== false;
  if (next === online) return;
  online = next;
  for (const listener of listeners) listener(next);
};

addNetworkStateListener(apply);
getNetworkStateAsync().then(apply, (error: unknown) => {
  console.warn('[connectivity] initial network state unavailable', error);
});

export const nativeConnectivity: Connectivity = {
  isOnline: () => online,
  subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
