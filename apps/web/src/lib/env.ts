import { z } from 'zod';

// The only reader of import.meta.env. A misconfigured build fails here, at
// boot, with the variable named, instead of as a blank page or a 401 later.

const optional = z
  .string()
  .optional()
  .transform((value) => value?.trim() || undefined);

const schema = z
  .object({
    VITE_SUPABASE_URL: z.string().url(),
    VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    VITE_POSTHOG_KEY: optional,
    VITE_PUBLIC_APP_URL: optional.pipe(z.string().url().optional()),
  })
  // On the web, URLs that leave the device use the page origin. In the
  // Capacitor shell the page origin is the phone itself, so the public URL is
  // required there.
  .refine((values) => !__NATIVE__ || values.VITE_PUBLIC_APP_URL, {
    message: 'VITE_PUBLIC_APP_URL is required for native builds',
    path: ['VITE_PUBLIC_APP_URL'],
  });

const parsed = schema.safeParse(import.meta.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment (see apps/web/env.ts): ${issues}`);
}

export const env = {
  supabaseUrl: parsed.data.VITE_SUPABASE_URL,
  supabaseKey: parsed.data.VITE_SUPABASE_PUBLISHABLE_KEY,
  posthogKey: parsed.data.VITE_POSTHOG_KEY,
  publicAppUrl: parsed.data.VITE_PUBLIC_APP_URL,
  isProd: import.meta.env.PROD,
} as const;
