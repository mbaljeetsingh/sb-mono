// The sign-in and sign-up rules the auth forms validate against.
import { z } from 'zod';

const email = z.string().trim().email('Enter a valid email address');

// Supabase's minimum (minimum_password_length in supabase/config.toml).
const newPassword = z.string().min(6, 'Password must be at least 6 characters');

const confirmed = <T extends { password: string; confirmPassword: string }>(
  values: T
) => values.password === values.confirmPassword;

const mismatch = {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
};

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});

export const signUpSchema = z
  .object({
    displayName: z.string().trim().max(80),
    email,
    password: newPassword,
    confirmPassword: z.string(),
  })
  .refine(confirmed, mismatch);

export const forgotPasswordSchema = z.object({ email });

export const changeEmailSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});

export const updatePasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine(confirmed, mismatch);

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ChangeEmailValues = z.infer<typeof changeEmailSchema>;
export type UpdatePasswordValues = z.infer<typeof updatePasswordSchema>;
