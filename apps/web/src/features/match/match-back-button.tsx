import {
  useCanGoBack,
  useLocation,
  useNavigate,
  useRouter,
} from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMatchClub } from './use-match-club';

/**
 * Back from a match page (its result, or watching it): a club match goes to
 * its club, wherever it was opened from (back through history when that's
 * where it came from, so history doesn't pile up club, match, club…); any
 * other goes back, or to setup when there's nothing to go back to (opened
 * from a shared link).
 */
export function MatchBackButton({ matchId }: { matchId: string }) {
  const clubId = useMatchClub(matchId);
  const fromClub = useLocation({
    select: (location) => location.state.fromClub,
  });
  const canGoBack = useCanGoBack();
  const router = useRouter();
  const navigate = useNavigate();
  const goBack = () => {
    if (clubId && fromClub === clubId && canGoBack) router.history.back();
    else if (clubId) void navigate({ to: '/c/$id', params: { id: clubId } });
    else if (canGoBack) router.history.back();
    else void navigate({ to: '/new', replace: true });
  };
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      aria-label={clubId ? 'Back to the club' : 'Back'}
      className="size-11 shrink-0 rounded-full"
      onClick={goBack}
    >
      <ChevronLeft className="size-6" />
    </Button>
  );
}
