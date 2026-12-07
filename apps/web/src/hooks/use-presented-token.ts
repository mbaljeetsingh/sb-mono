import { useRouterState } from '@tanstack/react-router';
import { useEffect } from 'react';

const storageKey = (matchId: string) => `sb:wt:${matchId}`;

function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * The co-scorer token this tab was given for a match: `?wt=` in the URL,
 * mirrored to sessionStorage (`sb:wt:{matchId}`) so it survives in-app
 * navigation that drops the query. Pass it to useMatchRow({ presentedToken })
 * and use `access.writeToken` from there; the owner never needs one.
 */
export function usePresentedToken(matchId: string): string | null {
  const fromUrl = useRouterState({
    select: (state) => {
      const wt = (state.location.search as Record<string, unknown>).wt;
      return typeof wt === 'string' && wt ? wt : null;
    },
  });
  const key = storageKey(matchId);

  useEffect(() => {
    if (!fromUrl) return;
    try {
      window.sessionStorage.setItem(key, fromUrl);
    } catch {
      // Storage blocked: the URL still carries it.
    }
  }, [key, fromUrl]);

  return fromUrl ?? readSession(key);
}
