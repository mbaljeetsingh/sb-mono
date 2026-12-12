import { useNavigate } from '@tanstack/react-router';
import { type ClubView, type SetClubView, saveClubView } from './club-view';

// Periods aren't here: a page opened without one picks the shortest period
// with results, so a choice of Today has to stay in the URL.
const DEFAULTS: ClubView = {
  players: 'doubles',
};

/** Change what the club page shows: into its URL (defaults left out) and
 *  this tab's memory of the club, replacing the history entry. */
export function useSetClubView(clubId: string): SetClubView {
  const navigate = useNavigate({ from: '/c/$id/' });
  return (patch) =>
    void navigate({
      replace: true,
      // A filter or the games sheet changes the view, not the page: stay put.
      resetScroll: false,
      search: (prev) => {
        const next: ClubView = { ...prev, ...patch };
        for (const key of Object.keys(DEFAULTS) as (keyof ClubView)[]) {
          if (next[key] === DEFAULTS[key]) delete next[key];
        }
        saveClubView(clubId, next);
        return next;
      },
    });
}
