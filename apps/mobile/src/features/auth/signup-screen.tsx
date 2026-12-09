import { signUpSchema, type SignUpValues } from '@sb/app';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { FormButton } from '@/components/form-button';
import { FormField } from '@/components/form-field';
import { Text } from '@/components/ui/text';
import { authErrorMessage, signUp } from '@/stores/auth';
import { AuthFooter, AuthForm } from './auth-form';

type Draft = SignUpValues;
type Errors = Partial<Record<keyof Draft | 'root', string>>;

/** Create an account. Confirming the email finishes on the web; then sign
 *  in here. */
export function SignupScreen() {
  const [draft, setDraft] = useState<Draft>({
    displayName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const set = (key: keyof Draft) => (value: string) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const submit = async () => {
    const parsed = signUpSchema.safeParse(draft);
    if (!parsed.success) {
      const { fieldErrors } = parsed.error.flatten();
      setErrors({
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
        // zod skips the object-level match check while a field fails, so
        // check it here too: every error shows on the first submit.
        confirmPassword:
          fieldErrors.confirmPassword?.[0] ??
          (draft.password === draft.confirmPassword
            ? undefined
            : 'Passwords do not match'),
      });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { email, password, displayName } = parsed.data;
      await signUp({ email, password, displayName: displayName || undefined });
      setSentTo(email);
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
        value={draft.confirmPassword}
        onChangeText={set('confirmPassword')}
        onSubmitEditing={() => void submit()}
        error={errors.confirmPassword}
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
