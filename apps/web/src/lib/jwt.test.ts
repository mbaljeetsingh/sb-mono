import { describe, expect, it } from 'vite-plus/test';
import { decodeJwtPayload, readRoleFromJwt } from './jwt';

const base64url = (value: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(value)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const token = (payload: Record<string, unknown>) =>
  `${base64url('{"alg":"HS256"}')}.${base64url(JSON.stringify(payload))}.sig`;

describe('readRoleFromJwt', () => {
  it('reads the user_role claim', () => {
    expect(readRoleFromJwt(token({ user_role: 'pro' }))).toBe('pro');
    expect(readRoleFromJwt(token({ user_role: 'admin' }))).toBe('admin');
  });

  it('decodes payloads that use the base64url alphabet', () => {
    // "?>" and "~~~" encode to "_" and "-" in base64url, which atob rejects.
    const payload = { user_role: 'free', note: '?>?>~~~ünï' };
    const encoded = base64url(JSON.stringify(payload));
    expect(encoded).toMatch(/[-_]/);
    expect(decodeJwtPayload(`x.${encoded}.y`)).toEqual(payload);
    expect(readRoleFromJwt(`x.${encoded}.y`)).toBe('free');
  });

  it('returns null for unknown roles and malformed tokens', () => {
    expect(readRoleFromJwt(token({ user_role: 'owner' }))).toBeNull();
    expect(readRoleFromJwt(token({}))).toBeNull();
    expect(readRoleFromJwt('not-a-jwt')).toBeNull();
    expect(readRoleFromJwt('a.%%%.c')).toBeNull();
    expect(readRoleFromJwt(null)).toBeNull();
  });
});
