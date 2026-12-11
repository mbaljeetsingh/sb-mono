import {
  useCanGoBack,
  useMatches,
  useNavigate,
  useRouter,
} from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * The app's (isNative) header on its plain pages (Profile, the legal pages,
 * sign-in), as a native stack draws it: Back on the left, the page's title
 * (its route's `staticData.title`) in the middle. Back leaves for /new when
 * there's nothing to go back to, as after a cold start from a link. Keep h-14:
 * the pages' sticky asides sit under it.
 */
export function NativeHeader() {
  const title = useMatches({
    select: (matches) => matches.at(-1)?.staticData.title ?? '',
  });
  const canGoBack = useCanGoBack();
  const router = useRouter();
  const navigate = useNavigate();
  const goBack = () => {
    if (canGoBack) router.history.back();
    else void navigate({ to: '/new', replace: true });
  };

  return (
    <header className="sticky top-0 z-30 grid h-[calc(3.5rem+env(safe-area-inset-top))] w-full shrink-0 grid-cols-[3rem_minmax(0,1fr)_3rem] items-center bg-background/80 pt-safe px-safe-or-1 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label="Back"
        className="size-11 rounded-full"
        onClick={goBack}
      >
        <ChevronLeft className="size-6" />
      </Button>
      <p className="truncate text-center text-[17px] font-semibold">{title}</p>
    </header>
  );
}
