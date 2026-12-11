import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { toast } from '@/components/ui/toast';
import { safeRedirect } from '@/lib/access';
import { refreshAuth } from '@/stores/auth';

// Where confirmation and OAuth links land. The Supabase client exchanges the
// PKCE `code` itself as it starts, so reading the session here waits for it.
export const Route = createFileRoute('/auth/callback')({
  validateSearch: z.object({
    redirect: z.string().optional().catch(undefined),
    next: z.string().optional().catch(undefined),
    error_description: z.string().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Signing you in…' }] }),
  beforeLoad: async ({ search }) => {
    await refreshAuth();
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
