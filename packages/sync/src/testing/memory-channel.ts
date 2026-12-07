import type { CrossTabChannel, CrossTabChannelFactory } from '../types';

/** BroadcastChannel semantics in memory: async, cloned, never echoed to the sender. */
export const createMemoryChannelHub = (): CrossTabChannelFactory => {
  const open = new Map<string, Set<Set<(message: unknown) => void>>>();
  return (name): CrossTabChannel => {
    const handlers = new Set<(message: unknown) => void>();
    const peers = open.get(name) ?? new Set();
    open.set(name, peers);
    peers.add(handlers);
    return {
      postMessage(message) {
        const copy = structuredClone(message);
        for (const other of peers) {
          if (other === handlers) continue;
          void Promise.resolve().then(() => {
            for (const handler of other) handler(copy);
          });
        }
      },
      subscribe(handler) {
        handlers.add(handler);
        return () => handlers.delete(handler);
      },
      close: () => peers.delete(handlers),
    };
  };
};
