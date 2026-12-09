import { useSyncExternalStore } from 'react';
import { useSyncClient } from './provider';

/** Whether the device is online, from the same seam the sync client
 *  reconciles on: false means certainly offline, true only maybe online. */
export function useOnline(): boolean {
  const { connectivity } = useSyncClient();
  return useSyncExternalStore(
    (onChange) => connectivity.subscribe(onChange),
    () => connectivity.isOnline(),
    () => true
  );
}
