// Browser adapters for the injected seams. The core never touches these
// globals directly, so a native app can supply its own.

import type {
  Connectivity,
  CrossTabChannel,
  CrossTabChannelFactory,
} from '../types';

/** BroadcastChannel-backed cross-tab channel; undefined where unsupported. */
export const broadcastChannelFactory: CrossTabChannelFactory | undefined =
  typeof BroadcastChannel === 'undefined'
    ? undefined
    : (name): CrossTabChannel => {
        const channel = new BroadcastChannel(name);
        return {
          postMessage: (message) => channel.postMessage(message),
          subscribe(handler) {
            const listener = (e: MessageEvent) => handler(e.data);
            channel.addEventListener('message', listener);
            return () => channel.removeEventListener('message', listener);
          },
          close: () => channel.close(),
        };
      };

/** navigator.onLine + the window online/offline events. */
export const browserConnectivity: Connectivity = {
  isOnline: () => (typeof navigator === 'undefined' ? true : navigator.onLine),
  subscribe(listener) {
    if (typeof window === 'undefined') return () => {};
    const online = () => listener(true);
    const offline = () => listener(false);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  },
};
