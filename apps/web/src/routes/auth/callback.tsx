import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { toast } from '@/components/ui/toast';
import { safeRedirect } from '@/lib/access';
import { refreshAuth, useAuthStore } from '@/stores/auth';

// Where confirmation and OAuth links land. The Supabase client exchanges the
// PKCE `code` itself as it starts, so reading the session here waits for it.
export const Route = createFileRoute('/auth/callback')({
  validateSearch: z.object({
    redirect: z.string().optional().catch(undefined),
    next: z.string().optional().catch(undefined),
    error_description: z.string().optional().catch(undefined),
    // The first of an email change's two links lands here with a note and
    // no code; the change applies when the other one is opened.
    message: z.string().optional().catch(undefined),
    // Read when the page opens, before the client strips it from the URL.
    code: z.string().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Signing you in…' }] }),
  beforeLoad: async ({ search }) => {
    await refreshAuth();
    if (search.message) {
      toast.success('One address confirmed', {
        description: 'Open the link sent to the other one to finish.',
      });
    }
    // Only an email change's links come back to /profile (changeEmail).
    // The last one applies the change on the server either way; only the
    // browser that asked for it holds the PKCE verifier to sign in here.
    if (search.code && search.next === '/profile') {
      const email = useAuthStore.getState().user?.email;
      toast.success('Email changed', {
        description: email
          ? `You now sign in with ${email}.`
          : 'Sign in with your new address.',
      });
    }
    if (search.error_description) {
      toast.error("Couldn't sign you in", {
        description: search.error_description,
      });
    }
    throw redirect({
      href: safeRedirect(search.redirect ?? search.next, '/new'),
      replace: true,
    });
  },
  // beforeLoad always redirects, so only the pending view ever shows.
  pendingComponent: SigningIn,
});

function SigningIn() {
  return (
    <p className="text-center text-sm text-muted-foreground">Signing you in…</p>
  );
}
