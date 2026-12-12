import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FieldError, FieldGroup } from '@/components/ui/field';
import { safeRedirect } from '@/lib/access';
import { errorMessage } from '@/lib/errors';
import { isNative, publicOrigin } from '@/lib/native';
import { signInWithPassword } from '@/stores/auth';
import { AuthFooter, AuthHeading } from './auth-card';
import { FormField } from './form-field';
import { type SignInValues, signInSchema } from './schemas';
import { SocialSignIn } from './social-sign-in';

function ForgotPasswordLink() {
  const className =
    'ml-auto text-sm text-fg-muted underline-offset-4 hover:text-foreground hover:underline';
  // In the app the reset runs on the web: the PKCE verifier lives in the
  // WebView, so a reset link (which opens in the phone's browser) could never
  // be exchanged there. Starting it in that browser keeps the two together.
  if (isNative) {
    return (
      <a
        href={`${publicOrigin()}/auth/forgot-password`}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        Forgot your password?
      </a>
    );
  }
  return (
    <Link to="/auth/forgot-password" className={className}>
      Forgot your password?
    </Link>
  );
}

export function SigninForm({ redirect }: { redirect?: string }) {
  const navigate = useNavigate();
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    try {
      await signInWithPassword(email, password);
      // Back where Sign in was tapped; else Home, not the landing page.
      await navigate({ href: safeRedirect(redirect, '/new') });
    } catch (error: unknown) {
      form.setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <div className="flex flex-col gap-6">
      <AuthHeading
        title="Sign in"
        description="Your matches, history and OBS links, on any device."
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
          <FormField
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            labelAside={<ForgotPasswordLink />}
            error={errors.password}
            {...form.register('password')}
          />
          <FieldError>{errors.root?.message}</FieldError>
          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="mt-1 h-12 w-full text-[15px] font-semibold"
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </Button>
          <SocialSignIn />
        </FieldGroup>
        <AuthFooter>
          Don't have an account?{' '}
          <Link to="/auth/signup" search={{ redirect }}>
            Sign up
          </Link>
        </AuthFooter>
      </form>
    </div>
  );
}
