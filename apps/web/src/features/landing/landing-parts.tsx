import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';

/** The bar across the top of the hero: the mark, and sign in. */
export function LandingNav() {
  return (
    <nav className="flex items-center justify-between py-5">
      <Link
        to="/"
        className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#f6f3ec]"
      >
        <img src="/logo.png" alt="" className="size-8 rounded-lg" />
        Scoreboard
      </Link>
      <Button
        variant="ghost"
        className="text-[#c9cbe0] hover:bg-white/10 hover:text-[#f6f3ec]"
        render={<Link to="/auth/signin" />}
      >
        Sign in
      </Button>
    </nav>
  );
}

/** The one call to action, everywhere it appears. */
export function StartScoring() {
  return (
    <Button
      size="lg"
      className="h-13 rounded-xl bg-[#f6f3ec] px-7 text-base font-semibold text-[#10142a] hover:bg-white"
      render={<Link to="/new" />}
    >
      Start scoring
    </Button>
  );
}
