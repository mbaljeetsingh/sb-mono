import { router } from 'expo-router';
import { ChevronRight, FileText, Shield } from 'lucide-react-native';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { FormButton } from '@/components/form-button';
import { OptionGroup, SectionLabel } from '@/components/option-group';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { env } from '@/env';
import { useAuthStore } from '@/stores/auth';
import { useThemeChoice } from '@/lib/theme';
import type { ThemeChoice } from '@sb/app';
import { ProfileCard } from './profile-card';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

/** /profile: who you are (or Sign in), this phone's appearance, and the
 *  legal pages. OBS links and password changes are on the web. */
export function ProfileScreen() {
  const { status, user, profile } = useAuthStore();
  const [theme, setTheme] = useThemeChoice();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-8 px-4 pt-2 pb-12"
    >
      {status === 'loading' ? null : user ? (
        <ProfileCard
          key={`${user.id}:${profile?.display_name ?? ''}`}
          userId={user.id}
          email={user.email ?? ''}
          profile={profile}
        />
      ) : (
        <SignedOut />
      )}
      <View>
        <SectionLabel>Appearance</SectionLabel>
        <OptionGroup
          label="Appearance"
          direction="row"
          options={THEMES}
          value={theme}
          onChange={setTheme}
        />
      </View>
      <View className="overflow-hidden rounded-2xl bg-card">
        <WebLink icon={Shield} label="Privacy" path="/privacy" />
        <View className="ml-14 h-px bg-border" />
        <WebLink icon={FileText} label="Terms" path="/terms" />
      </View>
    </ScrollView>
  );
}

function SignedOut() {
  return (
    <View className="gap-4 rounded-3xl bg-card p-5">
      <View className="gap-1">
        <Text className="text-xl font-bold tracking-tight">
          Your matches, on any device
        </Text>
        <Text className="text-[15px] text-muted-foreground">
          Scoring never needs an account. One keeps your match history and OBS
          links.
        </Text>
      </View>
      <View className="flex-row gap-2">
        <FormButton
          label="Sign in"
          isPrimary
          onPress={() => router.push('/auth/signin')}
        />
        <FormButton
          label="Create account"
          onPress={() => router.push('/auth/signup')}
        />
      </View>
    </View>
  );
}

function WebLink({
  icon,
  label,
  path,
}: {
  icon: typeof Shield;
  label: string;
  path: string;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL(`${env.publicOrigin}${path}`)}
      className="h-14 flex-row items-center gap-3 px-4 active:bg-accent"
    >
      <Icon as={icon} size={20} className="text-muted-foreground" />
      <Text className="flex-1 text-base font-medium">{label}</Text>
      <Icon as={ChevronRight} size={18} className="text-muted-foreground" />
    </Pressable>
  );
}
