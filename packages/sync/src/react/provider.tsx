import { type ReactNode, createContext, useContext, useState } from 'react';
import {
  type SyncClient,
  type SyncClientOptions,
  createSyncClient,
} from '../client';

const SyncContext = createContext<SyncClient | null>(null);

export type SyncProviderProps =
  | ({ client: SyncClient; children: ReactNode } & {
      [K in keyof SyncClientOptions]?: never;
    })
  | (SyncClientOptions & { client?: never; children: ReactNode });

/**
 * Makes a SyncClient available to the hooks. Pass the dependencies
 * (`supabase`, `store`, `deviceId`, `channelFactory`, `connectivity`) and
 * one is created on first render, or pass a ready `client`. Either way it is
 * fixed for the provider's lifetime — later prop changes are ignored.
 */
export function SyncProvider(props: SyncProviderProps) {
  const [client] = useState<SyncClient>(() =>
    props.client ? props.client : createSyncClient(props as SyncClientOptions)
  );
  return (
    <SyncContext.Provider value={client}>{props.children}</SyncContext.Provider>
  );
}

/** The SyncClient from the nearest SyncProvider — for the imperative helpers
 *  (markCreated, claimAnonymousMatches, deleteMatch, loadReplayEvents). */
export function useSyncClient(): SyncClient {
  const client = useContext(SyncContext);
  if (!client)
    throw new Error('useSyncClient must be used inside <SyncProvider>');
  return client;
}
