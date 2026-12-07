import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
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
import { uploadAvatar } from '@/data/avatars';
import { FormField } from '@/features/auth/form-field';
import { errorMessage } from '@/lib/errors';
import { compressImage } from '@/lib/image';
import { type UserProfile, updateProfile } from '@/stores/auth';
import { ProfilePhotoField } from './profile-photo-field';

const schema = z.object({ displayName: z.string().trim().max(80) });
type Values = z.infer<typeof schema>;

export function ProfileCard({ profile }: { profile: UserProfile }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { displayName: profile.display_name ?? '' },
  });
  const { errors, isSubmitting } = form.formState;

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
      toast.success('Profile updated');
    } catch (error: unknown) {
      form.setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>
          Shown on shared scoreboards and overlays.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={onSubmit}>
          <FieldGroup>
            <ProfilePhotoField
              file={photo}
              onFileChange={setPhoto}
              currentUrl={profile.avatar_url}
              name={form.watch('displayName') || profile.email || ''}
              disabled={isSubmitting}
            />
            <FormField
              id="displayName"
              label="Display name"
              placeholder="Your public name"
              autoComplete="nickname"
              error={errors.displayName}
              {...form.register('displayName')}
            />
            <FieldError>{errors.root?.message}</FieldError>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="self-start"
            >
              {isSubmitting ? 'Saving…' : 'Save profile'}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
