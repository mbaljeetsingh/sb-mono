import { env } from 'cloudflare:workers';
import { createFileRoute } from '@tanstack/react-router';
import { verifiedRole } from '@/data/session';
import {
  allowSignIn,
  serveTrackingFile,
} from '@/features/tracking/serve-tracking-file';

/** The tracking model and its runtime, for admins (data/tracking-files.ts). */
export const Route = createFileRoute('/api/tracking/$')({
  server: {
    handlers: {
      OPTIONS: allowSignIn,
      GET: ({ request, params }) =>
        serveTrackingFile(request, {
          bucket: env.TRACKING,
          key: params._splat ?? '',
          roleOf: verifiedRole,
        }),
    },
  },
});
