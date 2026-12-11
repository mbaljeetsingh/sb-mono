import {
  type ParsedLocation,
  redirect,
  type StaticDataRouteOption,
} from '@tanstack/react-router';
import { decideAccess, isGranted, normalizePath } from '@/lib/access';
import { AccessDeniedError } from '@/lib/errors';
import { isNative } from '@/lib/native';
import { authDetailsLoaded, initAuth, useAuthStore } from '@/stores/auth';

type Match = { pathname: string; staticData?: StaticDataRouteOption };

/**
 * The root route's guard, run before every navigation: who may open which
 * path (lib/access.ts) and per-route permissions
 * (`staticData.requiredPermission`).
 */
export async function guardAccess({
  location,
  matches,
}: {
  location: ParsedLocation;
  matches: readonly Match[];
}): Promise<void> {
  await initAuth();

  // An unmatched URL renders the 404 rather than a sign-in redirect.
  const leaf = matches.at(-1);
  if (
    !leaf ||
    normalizePath(leaf.pathname) !== normalizePath(location.pathname)
  )
    return;

  const decision = decideAccess({
    path: location.pathname,
    href: location.href,
    isAuthenticated: useAuthStore.getState().user !== null,
    isNative,
  });
  if (decision.kind === 'home') throw redirect({ to: '/new', replace: true });
  if (decision.kind === 'signin') {
    throw redirect({
      to: '/auth/signin',
      search: { redirect: decision.redirect },
      replace: true,
    });
  }

  const required = matches.flatMap((match) => {
    const permission = match.staticData?.requiredPermission;
    return permission ? [permission] : [];
  });
  if (!required.length) return;
  await authDetailsLoaded();
  const { permissions } = useAuthStore.getState();
  if (!required.every((permission) => isGranted(permissions, permission))) {
    throw new AccessDeniedError();
  }
}
