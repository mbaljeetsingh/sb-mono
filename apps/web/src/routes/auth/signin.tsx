import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { SigninForm } from '@/features/auth/signin-form';

export const Route = createFileRoute('/auth/signin')({
  staticData: { title: 'Sign in' },
  validateSearch: z.object({
    redirect: z.string().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Sign in' }] }),
  component: SigninRoute,
});

function SigninRoute() {
  const { redirect } = Route.useSearch();
  return <SigninForm redirect={redirect} />;
}
