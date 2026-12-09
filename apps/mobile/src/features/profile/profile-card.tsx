import { LogOut, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FormButton } from '@/components/form-button';
import { FormField } from '@/components/form-field';
import { toast } from '@/components/toast';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import {
  authErrorMessage,
  signOut,
  updateProfile,
  type UserProfile,
} from '@/stores/auth';
import { useDeleteAccount } from './use-delete-account';

/** Who you are on shared scoreboards and overlays, Sign out and Delete
 *  account. Photos are changed on the web. */
export function ProfileCard({
  userId,
  email,
  profile,
}: {
  userId: string;
  email: string;
  profile: UserProfile | null;
}) {
  const deleteAccount = useDeleteAccount();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const shown = profile?.display_name || email;

  const save = async () => {
    setSaving(true);
    setError(undefined);
    try {
      await updateProfile({ display_name: name.trim() || null });
      toast('Profile saved');
    } catch (e: unknown) {
      setError(authErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="gap-5 rounded-3xl bg-card p-5">
      <View className="flex-row items-center gap-4">
        <View className="size-16 items-center justify-center rounded-full bg-muted">
          <Text className="text-2xl font-bold">
            {(shown.trim()[0] ?? '?').toUpperCase()}
          </Text>
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-xl font-bold tracking-tight">
            {shown}
          </Text>
          <Text numberOfLines={1} className="text-sm text-muted-foreground">
            {email}
          </Text>
        </View>
      </View>
      <FormField
        label="Display name"
        description="Shown on shared scoreboards and overlays."
        placeholder="Your public name"
        autoComplete="nickname"
        value={name}
        onChangeText={setName}
        error={error}
        maxLength={80}
      />
      <View className="flex-row">
        <FormButton
          label={isSaving ? 'Saving…' : 'Save profile'}
          isPrimary
          isDisabled={isSaving}
          onPress={() => void save()}
        />
      </View>
      <View className="h-px bg-border" />
      <Pressable
        accessibilityRole="button"
        onPress={() => void signOut()}
        className="h-11 flex-row items-center justify-center gap-2 rounded-xl active:bg-accent"
      >
        <Icon as={LogOut} size={18} className="text-muted-foreground" />
        <Text className="text-[15px] text-muted-foreground">Sign out</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => deleteAccount(userId)}
        className="h-11 flex-row items-center justify-center gap-2 rounded-xl active:bg-accent"
      >
        <Icon as={Trash2} size={18} className="text-destructive" />
        <Text className="text-[15px] text-destructive">Delete account</Text>
      </Pressable>
    </View>
  );
}
