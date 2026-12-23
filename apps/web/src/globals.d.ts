/// <reference types="vite/client" />

/** Build-time constants from vite.config.ts `define`. */
declare const __APP_VERSION__: string;
/** True in the Capacitor shell's bundle (`vp build --mode native`). */
declare const __NATIVE__: boolean;
/** Where the ball tracking model is, or '' for no tracking. */
declare const __TRACKING_URL__: string;

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_POSTHOG_KEY?: string;
  readonly VITE_PUBLIC_APP_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** WebGPU, as far as it's used here: TypeScript has no types for it. */
interface Navigator {
  readonly gpu?: { requestAdapter: () => Promise<object | null> };
}
