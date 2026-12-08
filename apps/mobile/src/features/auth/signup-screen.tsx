import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { FormButton } from '@/components/form-button';
import { FormField } from '@/components/form-field';
import { Text } from '@/components/ui/text';
import { authErrorMessage, signUp } from '@/lib/auth';
import { AuthFooter, AuthForm, isEmail } from './auth-form';

type Draft = {
  displayName: string;
  email: string;
  password: string;
  confirm: string;
};
type Errors = Partial<Record<keyof Draft | 'root', string>>;

// Supabase's minimum (minimum_password_length in supabase/config.toml).
const MIN_PASSWORD = 6;

const check = (d: Draft): Errors => ({
  email: isEmail(d.email) ? undefined : 'Enter a valid email address',
  password:
    d.password.length >= MIN_PASSWORD
      ? undefined
      : `Password must be at least ${MIN_PASSWORD} characters`,
  confirm: d.confirm === d.password ? undefined : 'Passwords do not match',
});

/** Create an account. Confirming the email finishes on the web; then sign
 *  in here. */
export function SignupScreen() {
  const [draft, setDraft] = useState<Draft>({
    displayName: '',
    email: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const set = (key: keyof Draft) => (value: string) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const submit = async () => {
    const next = check(draft);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    try {
      await signUp({
        email: draft.email,
        password: draft.password,
        displayName: draft.displayName.trim() || undefined,
      });
      setSentTo(draft.email.trim());
    } catch (error: unknown) {
      setErrors({ root: authErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <AuthForm
        title="Check your email"
        description={`We sent a confirmation link to ${sentTo}. Open it to finish creating your account, then sign in here.`}
      >
        <View className="flex-row">
          <FormButton
            label="Back to sign in"
            isPrimary
            onPress={() => router.replace('/auth/signin')}
          />
        </View>
      </AuthForm>
    );
  }

  return (
    <AuthForm
      title="Sign up"
      description="Scoring never needs an account. One keeps your match history and OBS links."
      footer={
        <AuthFooter
          prompt="Already have an account?"
          action="Sign in"
          onPress={() => router.replace('/auth/signin')}
        />
      }
    >
      <FormField
        label="Display name"
        placeholder="How should we address you?"
        autoComplete="name"
        value={draft.displayName}
        onChangeText={set('displayName')}
        maxLength={80}
      />
      <FormField
        label="Email"
        placeholder="m@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        value={draft.email}
        onChangeText={set('email')}
        error={errors.email}
      />
      <FormField
        label="Password"
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        value={draft.password}
        onChangeText={set('password')}
        error={errors.password}
      />
      <FormField
        label="Confirm password"
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        value={draft.confirm}
        onChangeText={set('confirm')}
        onSubmitEditing={() => void submit()}
        error={errors.confirm}
      />
      {errors.root ? (
        <Text className="text-sm text-destructive">{errors.root}</Text>
      ) : null}
      <View className="flex-row">
        <FormButton
          label={isBusy ? 'Creating account…' : 'Sign up'}
          isPrimary
          isDisabled={isBusy}
          onPress={() => void submit()}
        />
      </View>
    </AuthForm>
  );
}
