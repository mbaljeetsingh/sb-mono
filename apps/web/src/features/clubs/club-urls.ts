import { publicOrigin } from '@/lib/native';
import type { ClubView } from './club-view';

/** The club's link: what the group opens, signed out. With a view, the link
 *  opens on it (`?period=week&sport=tennis`). */
export function clubUrl(clubId: string, view: ClubView = {}): string {
  const query = new URLSearchParams(
    Object.entries(view).filter(
      (entry): entry is [string, string] => !!entry[1]
    )
  ).toString();
  return `${publicOrigin()}/c/${clubId}${query ? `?${query}` : ''}`;
}

/** The owner's invite: the club's link with its join key. */
export const clubJoinUrl = (clubId: string, key: string): string =>
  clubUrl(clubId, { join: key });
