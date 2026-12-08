import type { Database } from '@sb/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

export type SyncSupabaseClient = SupabaseClient<Database>;

export type MatchRowRecord = Database['public']['Tables']['matches']['Row'];
export type MatchRowUpdate = Database['public']['Tables']['matches']['Update'];
export type MatchRowInsert = Database['public']['Tables']['matches']['Insert'];
export type EventRowRecord = Database['public']['Tables']['events']['Row'];

/** The shape of a Supabase/PostgREST error we look at. */
export type RemoteError = { code?: string; message?: string };

/**
 * Postgres failures carry a five-character SQLSTATE (23503 FK violation, 42501
 * RLS denial, P0001 raised by an RPC…) — retrying those can never succeed.
 * Network failures surface without one and are worth retrying.
 */
export const isTerminalError = (error: RemoteError): boolean =>
  typeof error.code === 'string' && /^[0-9A-Z]{5}$/.test(error.code);

/** Unique suffix for realtime channel names. `supabase.channel(name)` hands back
 *  an existing channel with the same name, already subscribed, so two owners
 *  of a channel must never share a name. */
export const channelSuffix = (): string =>
  Math.random().toString(36).slice(2, 10);
