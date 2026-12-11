import { publicOrigin } from '@/lib/native';

/** The club's link: what the group opens, signed out. */
export const clubUrl = (clubId: string): string =>
  `${publicOrigin()}/c/${clubId}`;
