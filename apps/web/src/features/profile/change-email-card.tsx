import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import { FormField } from '@/features/auth/form-field';
import {
  type ChangeEmailValues,
  changeEmailSchema,
} from '@/features/auth/schemas';
import { errorMessage } from '@/lib/errors';
import {
  WrongPasswordError,
  changeEmail,
  sendEmailChange,
  useAuthStore,
} from '@/stores/auth';
import { ProfileSection } from './profile-section';

const sameAddress = (a: string, b: string | undefined) =>
  a.trim().toLowerCase() === b?.trim().toLowerCase();

/**
 * The account's address, and a new one to move it to: same account, so its
 * matches and clubs stay. Only the new address confirms, so the current
 * password is asked. Only for accounts that sign in with a password; a
 * Google-only account's address belongs to Google.
 */
export function ChangeEmailCard() {
  const email = useAuthStore((state) => state.user?.email);
  const pendingEmail = useAuthStore((state) => state.user?.new_email);
  const hasPassword = useAuthStore(
    (state) => state.user?.app_metadata.providers?.includes('email') ?? false
  );
  const form = useForm<ChangeEmailValues>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const draft = useWatch({ control: form.control, name: 'email' });

  const onSubmit = form.handleSubmit(async ({ email: next, password }) => {
    try {
      await changeEmail(next, password);
      form.reset();
      toast.success(`Open the link sent to ${next}`, {
        description: `Until then you sign in with ${email}.`,
      });
    } catch (error: unknown) {
      if (error instanceof WrongPasswordError) {
        form.setError('password', { message: error.message });
      } else {
        toast.error(errorMessage(error));
      }
    }
  });

  if (!email || !hasPassword) return null;
  return (
    <ProfileSection
      id="email"
      title="Email"
      description="Where sign-in and password emails go. A new one keeps the same account, with its matches and clubs."
    >
      <form noValidate onSubmit={onSubmit}>
        <FieldGroup className="gap-4">
          {pendingEmail && (
            <PendingEmail current={email} pending={pendingEmail} />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="newEmail"
              label="New email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@example.com"
              description={
                <>
                  Now <span className="font-medium text-fg">{email}</span>
                </>
              }
              error={errors.email}
              {...form.register('email')}
            />
            <FormField
              id="currentPassword"
              label="Current password"
              type="password"
              autoComplete="current-password"
              error={errors.password}
              {...form.register('password')}
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            disabled={
              isSubmitting || !draft.trim() || sameAddress(draft, email)
            }
            className="h-11 self-start px-4"
          >
            {isSubmitting ? 'Sending…' : 'Change email'}
          </Button>
        </FieldGroup>
      </form>
    </ProfileSection>
  );
}

/** A change waiting on its link, with a way to send it again. */
function PendingEmail({
  current,
  pending,
}: {
  current: string;
  pending: string;
}) {
  const [isSending, setIsSending] = useState(false);

  const resend = async () => {
    setIsSending(true);
    try {
      await sendEmailChange(pending);
      toast.success('Sent again', { description: `To ${pending}.` });
    } catch (error: unknown) {
      toast.error(errorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Alert>
      <MailCheck />
      <AlertTitle>Waiting to confirm</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        <div>
          <div className="font-medium text-fg [overflow-wrap:anywhere]">
            {pending}
          </div>
          <div>
            Open the link sent to it to confirm. Until then you sign in with{' '}
            {current}.
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isSending}
          onClick={() => void resend()}
        >
          {isSending ? 'Sending…' : 'Resend'}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
