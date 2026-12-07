import { z } from 'zod';

// /dev/court's search params: the scene, and optionally one frame shown at
// the viewport's own size (for screenshots at real device sizes).

export const FRAME_IDS = [
  'auto',
  'compact-portrait',
  'compact-landscape',
  'regular',
  'desktop',
] as const;

export const courtSearchSchema = z.object({
  sport: z
    .enum([
      'badminton',
      'tennis',
      'padel',
      'pickleball',
      'table-tennis',
      'squash',
    ])
    .catch('badminton')
    .default('badminton'),
  doubles: z.boolean().catch(true).default(true),
  mode: z.enum(['scoring', 'setup']).catch('scoring').default('scoring'),
  moment: z.enum(['play', 'game-point']).catch('play').default('play'),
  swapped: z.boolean().catch(false).default(false),
  frame: z.enum(FRAME_IDS).optional().catch(undefined),
  scheme: z.enum(['dark', 'light']).optional().catch(undefined),
});

export type CourtSearch = z.infer<typeof courtSearchSchema>;
