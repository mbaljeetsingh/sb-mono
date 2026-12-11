import { createFileRoute } from '@tanstack/react-router';
import { SignupForm } from '@/features/auth/signup-form';

export const Route = createFileRoute('/auth/signup')({
  staticData: { title: 'Create account' },
  head: () => ({ meta: [{ title: 'Sign up' }] }),
  component: SignupForm,
});
