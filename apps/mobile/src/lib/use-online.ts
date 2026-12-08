import { useSyncExternalStore } from 'react';

import { nativeConnectivity } from './connectivity';

/** Whether the phone is online, from the same seam @sb/sync reconciles on. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => nativeConnectivity.subscribe(onChange),
    nativeConnectivity.isOnline
  );
}
