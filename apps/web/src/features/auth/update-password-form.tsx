import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FieldError, FieldGroup } from '@/components/ui/field';
import { errorMessage } from '@/lib/errors';
import { updatePassword } from '@/stores/auth';
import { AuthHeading } from './auth-card';
import { FormField } from './form-field';
import { type UpdatePasswordValues, updatePasswordSchema } from './schemas';

const REDIRECT_DELAY_MS = 1500;

/** Reached from the reset email; the code exchange has signed the user in. */
export function UpdatePasswordForm() {
  const navigate = useNavigate();
  const [isUpdated, setIsUpdated] = useState(false);
  const form = useForm<UpdatePasswordValues>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });
  const { errors, isSubmitting } = form.formState;

  useEffect(() => {
    if (!isUpdated) return;
    const id = window.setTimeout(
      () => void navigate({ to: '/new' }),
      REDIRECT_DELAY_MS
    );
    return () => window.clearTimeout(id);
  }, [isUpdated, navigate]);

  const onSubmit = form.handleSubmit(async ({ password }) => {
    try {
      await updatePassword(password);
      setIsUpdated(true);
    } catch (error: unknown) {
      form.setError('root', { message: errorMessage(error) });
    }
  });

  if (isUpdated) {
    return (
      <AuthHeading
        title="Password updated"
        description="Redirecting you to the app…"
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AuthHeading
        title="Set a new password"
        description="Choose a new password for your account."
      />
      <form noValidate onSubmit={onSubmit}>
        <FieldGroup>
          <FormField
            id="password"
            label="New password"
            type="password"
            autoComplete="new-password"
            error={errors.password}
            {...form.register('password')}
          />
          <FormField
            id="confirmPassword"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            error={errors.confirmPassword}
            {...form.register('confirmPassword')}
          />
          <FieldError>{errors.root?.message}</FieldError>
          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="mt-1 h-12 w-full text-[15px] font-semibold"
          >
            {isSubmitting ? 'Updating…' : 'Update password'}
          </Button>
        </FieldGroup>
      </form>
    </div>
  );
}
