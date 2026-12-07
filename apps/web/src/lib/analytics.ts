import type { AnyRouter } from '@tanstack/react-router';
import { env } from '@/env';
import { isNative } from './native';
import { setPostHog } from './posthog';
import { beforeSend, scrubPath } from './posthog-privacy';

/**
 * Start PostHog unless this is a dev box or no key is configured. The SDK is
 * only downloaded when it will run. The native shell is served from
 * capacitor://localhost or https://localhost, which is the store app, not a
 * dev box.
 */
export async function initAnalytics(router: AnyRouter) {
  const { hostname } = window.location;
  const isDevHost =
    !isNative &&
    (hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname === '127.0.0.1');
  if (!env.posthogKey || isDevHost) return;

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

  // SPA pageviews, with match ids scrubbed out of the path.
  const capturePageview = () =>
    posthog.capture('$pageview', {
      path: scrubPath(router.state.location.href),
    });
  capturePageview();
  router.subscribe('onResolved', ({ pathChanged }) => {
    if (pathChanged) capturePageview();
  });
}
