import { useNavigate } from '@tanstack/react-router';
import { type ClubView, type SetClubView, saveClubView } from './club-view';

const DEFAULTS: ClubView = {
  period: 'today',
  players: 'doubles',
  count: 'games',
  results: 'today',
};

/** Change what the club page shows: into its URL (defaults left out) and
 *  this tab's memory of the club, replacing the history entry. */
export function useSetClubView(clubId: string): SetClubView {
  const navigate = useNavigate({ from: '/c/$id/' });
  return (patch) =>
    void navigate({
      replace: true,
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
