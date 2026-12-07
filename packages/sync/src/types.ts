import type { RacquetEvent } from '@sb/engine';

/** One entry of a match's event log. Ids are ULIDs: sorting by id is replay order. */
export type MatchEvent = RacquetEvent;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

/** What a caller appends: the log stamps `id` and `ts`. */
export type NewMatchEvent = DistributiveOmit<MatchEvent, 'id' | 'ts'>;

/**
 * Async key-value persistence for the event log, tombstones and the
 * scored-on-this-device flags. IndexedDB on the web (`@sb/sync/idb`), an
 * in-memory map in tests (`createMemoryStore`); a native app plugs in its own.
 * Values must survive a structured clone / JSON round trip.
 */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

/** Same-device, cross-tab messaging (BroadcastChannel on the web). Messages are
 *  delivered to every *other* channel open on the same name, never the sender. */
export interface CrossTabChannel {
  postMessage(message: unknown): void;
  subscribe(handler: (message: unknown) => void): () => void;
  close(): void;
}

export type CrossTabChannelFactory = (name: string) => CrossTabChannel;

/** Network reachability. Reconcile runs whenever it flips back to online. */
export interface Connectivity {
  isOnline(): boolean;
  subscribe(listener: (isOnline: boolean) => void): () => void;
}

export type Listener = () => void;

/** The subscribe/getSnapshot pair every store exposes — the shape
 *  `useSyncExternalStore` wants. Snapshots keep their identity until
 *  something changes. */
export interface ReadableStore<T> {
  getSnapshot(): T;
  subscribe(listener: Listener): () => void;
}
