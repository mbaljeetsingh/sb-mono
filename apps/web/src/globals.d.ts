/// <reference types="vite/client" />

/** Build-time constants from vite.config.ts `define`. */
declare const __APP_VERSION__: string;
/** True in the Capacitor shell's bundle (`vp build --mode native`). */
declare const __NATIVE__: boolean;

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_POSTHOG_KEY?: string;
  readonly VITE_PUBLIC_APP_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** The Worker's bindings (void.config.ts), as far as they're used here. */
declare namespace Cloudflare {
  interface Env {
    readonly TRACKING: {
      get: (key: string) => Promise<{ body: ReadableStream } | null>;
    };
  }
}

/** WebGPU, as far as it's used here: TypeScript has no types for it. */
interface Navigator {
  readonly gpu?: { requestAdapter: () => Promise<object | null> };
}
