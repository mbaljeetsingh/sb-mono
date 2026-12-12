import { describe, expect, it } from 'vite-plus/test';
import {
  decideAccess,
  isGranted,
  isGuestOnlyPath,
  isPublicPath,
  safeRedirect,
} from './access';

describe('isPublicPath', () => {
  it.each([
    '/',
    '/new',
    '/history',
    '/privacy',
    '/privacy/',
    '/terms/',
    '/delete-account',
    '/auth/signin',
    '/auth/callback',
    '/m/01ABC',
    '/m/01ABC/control',
    '/d/xyz/overlay',
    '/d/xyz/overlay/',
    '/clubs',
    '/c/01ABC',
  ])('%s is public', (path) => {
    expect(isPublicPath(path)).toBe(true);
  });

  it.each([
    '/profile',
    '/profile/',
    '/d/xyz',
    '/admin',
    '/historyx',
    '/auth',
    '/m',
    '/c',
    '/clubsx',
  ])('%s needs a session', (path) => {
    expect(isPublicPath(path)).toBe(false);
  });
});

describe('isGuestOnlyPath', () => {
  it('covers signin, signup and forgot-password only', () => {
    expect(isGuestOnlyPath('/auth/signin')).toBe(true);
    expect(isGuestOnlyPath('/auth/signup/')).toBe(true);
    expect(isGuestOnlyPath('/auth/forgot-password')).toBe(true);
    expect(isGuestOnlyPath('/auth/reset-password')).toBe(false);
    expect(isGuestOnlyPath('/auth/callback')).toBe(false);
  });
});

describe('decideAccess', () => {
  it('sends signed-out users to sign-in with the full href', () => {
    expect(
      decideAccess({
        path: '/profile',
        href: '/profile?tab=a#b',
        isAuthenticated: false,
      })
    ).toEqual({ kind: 'signin', redirect: '/profile?tab=a#b' });
  });

  it('lets signed-out users through public paths', () => {
    expect(
      decideAccess({
        path: '/m/x/control',
        href: '/m/x/control',
        isAuthenticated: false,
      })
    ).toEqual({ kind: 'allow' });
  });

  it('bounces signed-in users off the guest-only auth pages', () => {
    expect(
      decideAccess({
        path: '/auth/signin',
        href: '/auth/signin',
        isAuthenticated: true,
      })
    ).toEqual({ kind: 'home' });
    expect(
      decideAccess({
        path: '/auth/reset-password',
        href: '/auth/reset-password',
        isAuthenticated: true,
      })
    ).toEqual({ kind: 'allow' });
  });

  it('opens a signed-out Profile in the app only', () => {
    const profile = { path: '/profile/', href: '/profile/' };
    expect(
      decideAccess({ ...profile, isAuthenticated: false, isNative: true })
    ).toEqual({ kind: 'allow' });
    expect(decideAccess({ ...profile, isAuthenticated: false })).toEqual({
      kind: 'signin',
      redirect: '/profile/',
    });
    expect(
      decideAccess({
        path: '/admin',
        href: '/admin',
        isAuthenticated: false,
        isNative: true,
      })
    ).toEqual({ kind: 'signin', redirect: '/admin' });
  });

  it('lets signed-in users through private paths', () => {
    expect(
      decideAccess({
        path: '/profile',
        href: '/profile',
        isAuthenticated: true,
      })
    ).toEqual({ kind: 'allow' });
  });
});

describe('safeRedirect', () => {
  it('keeps same-origin paths', () => {
    expect(safeRedirect('/m/x/control?y=1')).toBe('/m/x/control?y=1');
  });

  it.each([
    undefined,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    42,
  ])('refuses %s', (value) => {
    expect(safeRedirect(value)).toBe('/');
  });
});

describe('isGranted', () => {
  it('matches one permission or any of several', () => {
    expect(isGranted(['match.create'], 'match.create')).toBe(true);
    expect(isGranted(['match.create'], ['theme.use.pro', 'match.create'])).toBe(
      true
    );
    expect(isGranted([], 'match.create')).toBe(false);
    expect(isGranted(['theme.use.free'], ['theme.use.pro'])).toBe(false);
  });
});
