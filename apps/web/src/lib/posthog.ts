// PostHog access for app code. The client is initialised in exactly one place
// (lib/analytics.ts), which hands it over with setPostHog(). Everything else
// goes through trackEvent() / getPostHog(), which no-op while analytics is off
// (localhost, no key).
import type { PostHog } from 'posthog-js';

let instance: PostHog | null = null;

export function setPostHog(client: PostHog) {
  instance = client;
}

export function getPostHog(): PostHog | null {
  return instance;
}

export function trackEvent(
  event: string,
  properties?: Record<string, unknown>
) {
  instance?.capture(event, properties);
}
