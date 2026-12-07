import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { FieldError, FieldGroup } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import { FormField } from '@/features/auth/form-field';
import {
  type UpdatePasswordValues,
  updatePasswordSchema,
} from '@/features/auth/schemas';
import { errorMessage } from '@/lib/errors';
import { updatePassword } from '@/stores/auth';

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
    <Card>
      <CardHeader>
        <CardTitle>Change password</CardTitle>
        <CardDescription>
          Updates immediately. You'll stay signed in.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={onSubmit}>
          <FieldGroup>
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
            <FieldError>{errors.root?.message}</FieldError>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="self-start"
            >
              {isSubmitting ? 'Updating…' : 'Update password'}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
