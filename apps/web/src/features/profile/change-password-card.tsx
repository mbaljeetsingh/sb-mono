import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FieldError, FieldGroup } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import { FormField } from '@/features/auth/form-field';
import {
  type UpdatePasswordValues,
  updatePasswordSchema,
} from '@/features/auth/schemas';
import { errorMessage } from '@/lib/errors';
import { updatePassword } from '@/stores/auth';
import { ProfileSection } from './profile-section';

export function ChangePasswordCard() {
  const form = useForm<UpdatePasswordValues>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ password }) => {
    try {
      await updatePassword(password);
      form.reset();
      toast.success('Password updated');
    } catch (error: unknown) {
      form.setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <ProfileSection
      id="password"
      title="Password"
      description="Takes effect at once. You stay signed in on this device."
    >
      <form noValidate onSubmit={onSubmit}>
        <FieldGroup className="gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="newPassword"
              label="New password"
              type="password"
              autoComplete="new-password"
              error={errors.password}
              {...form.register('password')}
            />
            <FormField
              id="confirmNewPassword"
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword}
              {...form.register('confirmPassword')}
            />
          </div>
          <FieldError>{errors.root?.message}</FieldError>
          <Button
            type="submit"
            variant="secondary"
            disabled={isSubmitting}
            className="h-11 self-start px-4"
          >
            {isSubmitting ? 'Updating…' : 'Update password'}
          </Button>
        </FieldGroup>
      </form>
    </ProfileSection>
  );
}
