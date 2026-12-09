import type { AnyRouter } from '@tanstack/react-router';
import type { PostHog } from 'posthog-js';
import { env } from '@/lib/env';
import { setPostHog } from './posthog';
import { beforeSend, scrubPath } from './posthog-privacy';

let posthogLoaded: Promise<PostHog | undefined> | undefined;

/**
 * Start PostHog unless this is a dev box or no key is configured, and send a
 * pageview per route. The SDK is only downloaded when it will run, and
 * started once per page. Resolves to the pageview listener's unsubscribe.
 */
export async function initAnalytics(
  router: AnyRouter
): Promise<(() => void) | undefined> {
  posthogLoaded ??= loadPostHog();
  const posthog = await posthogLoaded;
  if (!posthog) return undefined;

  // SPA pageviews, with match ids scrubbed out of the path.
  const capturePageview = () =>
    posthog.capture('$pageview', {
      path: scrubPath(router.state.location.href),
    });
  capturePageview();
  return router.subscribe('onResolved', ({ pathChanged }) => {
    if (pathChanged) capturePageview();
  });
}

async function loadPostHog(): Promise<PostHog | undefined> {
  const { hostname } = window.location;
  const isDevHost =
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname === '127.0.0.1';
  if (!env.posthogKey || isDevHost) return undefined;

  const { default: posthog } = await import('posthog-js');
  posthog.init(env.posthogKey, {
    api_host: 'https://us.i.posthog.com',
    person_profiles: 'identified_only',
    capture_pageview: false,
    capture_pageleave: true,
    autocapture: true,
    // Tapped text can be a player name (recent-player chips on /new); see
    // posthog-privacy.ts for what else is stripped before sending.
    mask_all_text: true,
    mask_all_element_attributes: true,
    before_send: beforeSend,
  });
  setPostHog(posthog);
  return posthog;
}
