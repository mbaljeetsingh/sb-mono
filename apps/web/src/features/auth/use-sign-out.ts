import { useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { signOut } from '@/stores/auth';

/** Sign out, then land on the sign-in page. */
export function useSignOut() {
  const navigate = useNavigate();
  return useCallback(async () => {
    await signOut();
    await navigate({ to: '/auth/signin' });
  }, [navigate]);
}
