import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FieldError, FieldGroup } from '@/components/ui/field';
import { errorMessage } from '@/lib/errors';
import { resetPassword } from '@/stores/auth';
import { AuthFooter, AuthHeading } from './auth-card';
import { FormField } from './form-field';
import { type ForgotPasswordValues, forgotPasswordSchema } from './schemas';

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ email }) => {
    try {
      await resetPassword(email);
      setSentTo(email);
    } catch (error: unknown) {
      form.setError('root', { message: errorMessage(error) });
    }
  });

  if (sentTo) {
    return (
      <div className="flex flex-col gap-6">
        <AuthHeading
          title="Check your email"
          description={
            <>
              If an account exists for{' '}
              <span className="font-medium text-foreground">{sentTo}</span>,
              we've sent a link to reset your password.
            </>
          }
        />
        <Link
          to="/auth/signin"
          className="text-sm font-semibold underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AuthHeading
        title="Forgot your password?"
        description="Enter the email you signed up with and we'll send a reset link."
      />
      <form noValidate onSubmit={onSubmit}>
        <FieldGroup>
          <FormField
            id="email"
            label="Email"
            type="email"
            placeholder="m@example.com"
            autoComplete="email"
            error={errors.email}
            {...form.register('email')}
          />
          <FieldError>{errors.root?.message}</FieldError>
          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="mt-1 h-12 w-full text-[15px] font-semibold"
          >
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </Button>
        </FieldGroup>
        <AuthFooter>
          Remembered it? <Link to="/auth/signin">Sign in</Link>
        </AuthFooter>
      </form>
    </div>
  );
}
