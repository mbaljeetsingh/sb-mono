import { useSyncClient } from '@sb/sync/react';
import { useEffect } from 'react';

import { toast } from '@/components/toast';
import { onSignedIn } from '@/lib/auth';

/** Gives the account the anonymous matches created on this phone (it holds
 *  their owner keys), on every sign-in. Idempotent, as on the web. */
export function ClaimOnSignIn() {
  const client = useSyncClient();
  useEffect(
    () =>
      onSignedIn(() => {
        client
          .claimAnonymousMatches()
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
