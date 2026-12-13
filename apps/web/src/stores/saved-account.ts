import { prefKeys } from '@sb/app';
import type { User } from '@supabase/supabase-js';
import type { AppPermission, UserProfile } from '@/data/profile';
import { readStorage, writeStorage } from '@/hooks/use-local-storage';
import type { AppRole } from '@/lib/jwt';

// The account last signed in on this device (`sb:account`). Reading the
// stored session needs the network once its access token has expired (an
// hour), so without a connection the app would start signed out and show
// none of the account's saved pages. Kept until the server says the session
// is gone; it grants nothing by itself, since every request still needs a
// session the server accepts.

export type SavedAccount = {
  user: User;
  profile: UserProfile | null;
  role: AppRole | null;
  permissions: AppPermission[];
};

const isSavedAccount = (value: unknown): value is SavedAccount | null =>
  value === null ||
  (typeof value === 'object' &&
    typeof (value as { user?: { id?: unknown } }).user?.id === 'string' &&
    Array.isArray((value as { permissions?: unknown }).permissions));

export const readSavedAccount = (): SavedAccount | null =>
  readStorage<SavedAccount | null>(prefKeys.account, null, isSavedAccount);

export const saveAccount = (account: SavedAccount): void =>
  writeStorage(prefKeys.account, account);

export const forgetAccount = (): void =>
  writeStorage(prefKeys.account, undefined);
