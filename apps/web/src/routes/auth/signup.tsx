import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { SignupForm } from '@/features/auth/signup-form';

export const Route = createFileRoute('/auth/signup')({
  staticData: { title: 'Create account' },
  // Where to go once the account is confirmed and signed in (a club's
  // invite link, say); kept through the confirmation email.
  validateSearch: z.object({
    redirect: z.string().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Sign up' }] }),
  component: SignupRoute,
});

function SignupRoute() {
  const { redirect } = Route.useSearch();
  return <SignupForm redirect={redirect} />;
}
