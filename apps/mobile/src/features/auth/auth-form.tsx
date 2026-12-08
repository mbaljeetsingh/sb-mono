import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';

/** The frame of the sign-in and sign-up screens: title, text, the form,
 *  kept above the keyboard. */
export function AuthForm({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="gap-6 px-5 pt-4 pb-12"
      >
        <View className="gap-2">
          <Text
            accessibilityRole="header"
            className="text-3xl leading-tight font-bold tracking-tight"
          >
            {title}
          </Text>
          <Text className="text-[15px] leading-relaxed text-muted-foreground">
            {description}
          </Text>
        </View>
        <View className="gap-5">{children}</View>
        {footer}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** "Don't have an account? Sign up". */
export function AuthFooter({
  prompt,
  action,
  onPress,
}: {
  prompt: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <Text className="text-center text-sm text-muted-foreground">
      {prompt}{' '}
      <Text
        accessibilityRole="link"
        onPress={onPress}
        className="text-sm font-semibold text-foreground"
      >
        {action}
      </Text>
    </Text>
  );
}

export const isEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
