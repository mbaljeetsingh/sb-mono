import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth';
import { RecentMatchCard } from './recent-match-card';

// "Welcome back" only means something to a signed-in user; anonymous
// visitors get the value proposition instead.
function Greeting() {
  const isAuthenticated = useAuthStore((state) => state.user !== null);
  const name = useAuthStore((state) => state.profile?.display_name);
  if (!isAuthenticated) return <>Free &amp; open source · no sign-up needed</>;
  return <>{name ? `Welcome back, ${name}` : 'Welcome back'}</>;
}

export function LandingScreen() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3.5rem-3.5rem)] max-w-3xl flex-col items-center justify-center px-6 text-center md:min-h-[calc(100dvh-3.5rem)]">
      <p className="mb-3 text-sm text-muted-foreground">
        <Greeting />
      </p>
      <h1 className="mb-3 text-[clamp(30px,8vw,46px)] leading-[1.08] font-semibold tracking-tight text-balance">
        A live scorecard for racquet sports.
      </h1>
      <p className="mb-8 text-[17px] leading-relaxed text-muted-foreground">
        Score from your phone. Show on OBS, a TV, or anywhere.
      </p>
      <Button size="lg" className="h-12 px-6" render={<Link to="/new" />}>
        New match
      </Button>
      <RecentMatchCard />
    </div>
  );
}
