import type { Database } from '@sb/shared';

export type AppRole = Database['public']['Enums']['app_role'];

const ROLES: readonly AppRole[] = ['admin', 'free', 'pro'];

const isRole = (value: unknown): value is AppRole =>
  ROLES.includes(value as AppRole);

/** Payload of a JWT, or null. JWT segments are base64url, not base64. */
export function decodeJwtPayload(
  token: string
): Record<string, unknown> | null {
  const segment = token.split('.')[1];
  if (!segment) return null;
  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '='
    );
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** The `user_role` claim injected by custom_access_token_hook. */
export function readRoleFromJwt(
  token: string | null | undefined
): AppRole | null {
  if (!token) return null;
  const role = decodeJwtPayload(token)?.user_role;
  return isRole(role) ? role : null;
}
