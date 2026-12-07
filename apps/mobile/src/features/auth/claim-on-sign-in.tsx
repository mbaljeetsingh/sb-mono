import { useSyncClient } from '@sb/sync/react';
import { useEffect } from 'react';

import { toast } from '@/components/toast';
import { onSignedIn } from '@/lib/auth';

/** Gives the account the matches this phone scored anonymously, on every
 *  sign-in. Idempotent (only rows still unowned move), as on the web. */
export function ClaimOnSignIn() {
  const client = useSyncClient();
  useEffect(
    () =>
      onSignedIn((userId) => {
        client
          .claimAnonymousMatches(userId)
          .then((claimed) => {
            if (claimed > 0)
              toast(
                claimed === 1
                  ? 'Claimed 1 match from this phone'
                  : `Claimed ${claimed} matches from this phone`
              );
          })
          .catch((error: unknown) => console.warn('[auth] claim', error));
      }),
    [client]
  );
  return null;
}
