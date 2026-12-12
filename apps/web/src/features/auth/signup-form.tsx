import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FieldError, FieldGroup } from '@/components/ui/field';
import { errorMessage } from '@/lib/errors';
import { isNative } from '@/lib/native';
import { signUp } from '@/stores/auth';
import { AuthFooter, AuthHeading } from './auth-card';
import { FormField } from './form-field';
import { type SignUpValues, signUpSchema } from './schemas';
import { SocialSignIn } from './social-sign-in';

function CheckYourEmail({
  email,
  redirect,
}: {
  email: string;
  redirect?: string;
}) {
  return (
    <div className="flex flex-col gap-6">
      <AuthHeading
        title="Thanks for signing up!"
        description="Check your email to confirm your account"
      />
      <p className="text-sm text-muted-foreground">
        We sent a confirmation link to{' '}
        <span className="font-medium text-foreground">{email}</span>. Click it
        to finish creating your account, then come back here to sign in.
        {isNative &&
          ' The link opens in your browser; the app signs in here, with your email and password.'}
      </p>
      <Link
        to="/auth/signin"
        search={{ redirect }}
        className="text-sm font-semibold underline-offset-4 hover:underline"
      >
        Back to sign in
      </Link>
    </div>
  );
}

export function SignupForm({ redirect }: { redirect?: string }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(
    async ({ displayName, email, password }) => {
      try {
        await signUp({
          email,
          password,
          displayName: displayName || undefined,
          redirect,
        });
        setSentTo(email);
      } catch (error: unknown) {
        form.setError('root', { message: errorMessage(error) });
      }
    }
  );

  if (sentTo) return <CheckYourEmail email={sentTo} redirect={redirect} />;

  return (
    <div className="flex flex-col gap-6">
      <AuthHeading
        title="Sign up"
        description="Scoring never needs an account. One keeps your match history and OBS links."
      />
      <form noValidate onSubmit={onSubmit}>
        <FieldGroup>
          <FormField
            id="displayName"
            label="Display name"
            placeholder="How should we address you?"
            autoComplete="name"
            error={errors.displayName}
            {...form.register('displayName')}
          />
          <FormField
            id="email"
            label="Email"
            type="email"
            placeholder="m@example.com"
            autoComplete="email"
            error={errors.email}
            {...form.register('email')}
          />
          <FormField
            id="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            error={errors.password}
            {...form.register('password')}
          />
          <FormField
            id="confirmPassword"
            label="Confirm password"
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
            {isSubmitting ? 'Creating account…' : 'Sign up'}
          </Button>
          <SocialSignIn />
        </FieldGroup>
        <AuthFooter>
          Already have an account?{' '}
          <Link to="/auth/signin" search={{ redirect }}>
            Sign in
          </Link>
        </AuthFooter>
      </form>
    </div>
  );
}
