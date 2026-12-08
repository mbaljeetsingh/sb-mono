import { zodResolver } from '@hookform/resolvers/zod';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FieldError, FieldGroup } from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/toast';
import { uploadAvatar } from '@/data/avatars';
import { FormField } from '@/features/auth/form-field';
import { useSignOut } from '@/features/auth/use-sign-out';
import { errorMessage } from '@/lib/errors';
import { compressImage } from '@/lib/image';
import { type UserProfile, updateProfile, useAuthStore } from '@/stores/auth';
import { ProfilePhotoField } from './profile-photo-field';

const schema = z.object({ displayName: z.string().trim().max(80) });
type Values = z.infer<typeof schema>;

/**
 * Who you are on shared scoreboards and overlays: photo, display name, the
 * account it belongs to, and Sign out. The page's one primary action is Save.
 */
export function ProfileCard({ profile }: { profile: UserProfile }) {
  const email = useAuthStore((state) => state.user?.email) ?? profile.email;
  const role = useAuthStore((state) => state.role);
  const signOut = useSignOut();
  const [photo, setPhoto] = useState<File | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: profile.display_name ?? '' },
  });
  const { errors, isSubmitting } = form.formState;
  const name = useWatch({ control: form.control, name: 'displayName' });

  const onSubmit = form.handleSubmit(async ({ displayName }) => {
    try {
      const avatarUrl = photo
        ? await uploadAvatar(
            await compressImage(photo),
            profile.id,
            profile.avatar_url
          )
        : profile.avatar_url;
      await updateProfile({
        display_name: displayName || null,
        avatar_url: avatarUrl,
      });
      setPhoto(null);
      toast.success('Profile saved');
    } catch (error: unknown) {
      form.setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <div className="flex flex-col gap-5 rounded-3xl bg-card p-5 sm:p-6">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        <div className="flex items-center gap-4 lg:flex-col lg:gap-3 lg:text-center">
          <ProfilePhotoField
            file={photo}
            onFileChange={setPhoto}
            currentUrl={profile.avatar_url}
            name={name || email || ''}
            disabled={isSubmitting}
          />
          <div className="min-w-0 flex-1 lg:max-w-full">
            <h1 className="truncate text-xl font-bold tracking-tight lg:text-2xl">
              {profile.display_name || email}
            </h1>
            <p className="truncate text-sm text-fg-muted">{email}</p>
            {role && (
              <p className="mt-2 inline-flex rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-fg-muted">
                {role.charAt(0).toUpperCase() + role.slice(1)} account
              </p>
            )}
          </div>
        </div>
        <FieldGroup className="gap-4">
          <FormField
            id="displayName"
            label="Display name"
            description="Shown on shared scoreboards and overlays."
            placeholder="Your public name"
            autoComplete="nickname"
            error={errors.displayName}
            {...form.register('displayName')}
          />
          <FieldError>{errors.root?.message}</FieldError>
          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="h-11 w-full text-[15px] font-semibold"
          >
            {isSubmitting ? 'Saving…' : 'Save profile'}
          </Button>
        </FieldGroup>
      </form>
      <Separator />
      <Button
        variant="ghost"
        className="h-11 w-full text-[15px] text-fg-muted"
        onClick={() => void signOut()}
      >
        <LogOut />
        Sign out
      </Button>
    </div>
  );
}
