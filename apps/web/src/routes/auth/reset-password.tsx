import { createFileRoute } from '@tanstack/react-router';
import { UpdatePasswordForm } from '@/features/auth/update-password-form';

export const Route = createFileRoute('/auth/reset-password')({
  staticData: { title: 'Reset password' },
  head: () => ({ meta: [{ title: 'Reset password' }] }),
  component: UpdatePasswordForm,
});
