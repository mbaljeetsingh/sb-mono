import { signInSchema } from '@sb/app';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { FormButton } from '@/components/form-button';
import { FormField } from '@/components/form-field';
import { Text } from '@/components/ui/text';
import { env } from '@/env';
import { authErrorMessage, signInWithPassword } from '@/stores/auth';
import { AuthFooter, AuthForm } from './auth-form';

/** Email and password. A password reset runs on the web: the reset link
 *  opens in the phone's browser, so it starts there too. */
export function SigninScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    root?: string;
  }>({});
  const [isBusy, setBusy] = useState(false);

  const submit = async () => {
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const { fieldErrors } = parsed.error.flatten();
      setErrors({
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
      });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await signInWithPassword(parsed.data.email, parsed.data.password);
      if (router.canGoBack()) router.back();
      else router.replace('/profile');
    } catch (error: unknown) {
      setErrors({ root: authErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthForm
      title="Sign in"
      description="Your matches, history and OBS links, on any device."
      footer={
        <AuthFooter
          prompt="Don't have an account?"
          action="Sign up"
          onPress={() => router.replace('/auth/signup')}
        />
      }
    >
      <FormField
        label="Email"
        placeholder="m@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
      />
      <FormField
        label="Password"
        labelAside={
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              void Linking.openURL(`${env.publicOrigin}/auth/forgot-password`)
            }
          >
            <Text className="text-sm text-muted-foreground">
              Forgot your password?
            </Text>
          </Pressable>
        }
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={() => void submit()}
        error={errors.password}
      />
      {errors.root ? (
        <Text className="text-sm text-destructive">{errors.root}</Text>
      ) : null}
      <View className="flex-row">
        <FormButton
          label={isBusy ? 'Signing in…' : 'Sign in'}
          isPrimary
          isDisabled={isBusy}
          onPress={() => void submit()}
        />
      </View>
    </AuthForm>
  );
}
