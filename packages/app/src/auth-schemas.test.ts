import { describe, expect, it } from 'vite-plus/test';
import {
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
} from './auth-schemas';

describe('auth schemas', () => {
  it('trims the email', () => {
    expect(signInSchema.parse({ email: ' a@b.co ', password: 'x' }).email).toBe(
      'a@b.co'
    );
  });

  it('rejects a short password on sign-up', () => {
    const result = signUpSchema.safeParse({
      displayName: '',
      email: 'a@b.co',
      password: '12345',
      confirmPassword: '12345',
    });
    expect(result.success).toBe(false);
  });

  it('reports a mismatch on the confirmation field', () => {
    const result = updatePasswordSchema.safeParse({
      password: '123456',
      confirmPassword: '1234567',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['confirmPassword']);
  });
});
