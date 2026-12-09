import type { AnyRouter } from '@tanstack/react-router';
import { initAnalytics } from '@/lib/analytics';

let started = false;

/**
 * Analytics and the service worker (offline scoring; built by
 * apps/web/service-worker.ts). Called from the root layout's effect; runs once
 * per page load (StrictMode runs effects twice in dev).
 */
export function startClientServices(router: AnyRouter) {
  if (started) return;
  started = true;
  initAnalytics(router).catch((error: unknown) =>
    console.warn('analytics:', error)
  );
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    registerServiceWorker().catch((error: unknown) =>
      console.warn('service worker:', error)
    );
  }
}

async function registerServiceWorker() {
  const { Workbox } = await import('workbox-window');
  const worker = new Workbox('/sw.js');
  // A new deploy's worker takes over (skipWaiting): reload onto its files.
  worker.addEventListener('controlling', (event) => {
    if (event.isUpdate) window.location.reload();
  });
  await worker.register();
}
