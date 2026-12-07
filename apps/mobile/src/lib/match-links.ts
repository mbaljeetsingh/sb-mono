import { matchUrls } from '@sb/sync';

import { env } from '@/env';

/** The URLs a match is shared by, on the public web app: the phone's own
 *  origin would point OBS and the TV at the phone. */
export const matchLinks = (matchId: string, writeToken?: string | null) =>
  matchUrls(env.publicOrigin, matchId, { writeToken });

/** "floor.sb-web.localhost/m/01…": a link as a person reads it. */
export const bareUrl = (url: string) => url.replace(/^https?:\/\//, '');
