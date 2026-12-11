import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { LegalLinks } from './legal-links';

/**
 * The app's Profile when signed out, as the Expo app had it: why an account
 * helps and the way in, then the legal pages (appearance is in the More
 * sheet).
 * The web sends signed-out visitors to sign-in instead (lib/access.ts).
 */
export function SignedOutProfile() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8 px-1.5 pt-4 pb-10 sm:px-0 sm:pt-10">
      <section className="flex flex-col gap-4 rounded-3xl bg-card p-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold tracking-tight">
            Your matches, on any device
          </h2>
          <p className="text-[15px] text-fg-muted">
            Scoring never needs an account. One keeps your match history and OBS
            links.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="lg"
            className="h-11 flex-1 text-[15px] font-semibold"
            render={
              <Link to="/auth/signin" search={{ redirect: '/profile' }} />
            }
          >
            Sign in
          </Button>
          <Button
            variant="secondary"
            size="lg"
            className="h-11 flex-1 text-[15px] font-semibold"
            render={<Link to="/auth/signup" />}
          >
            Create account
          </Button>
        </div>
      </section>
      <LegalLinks />
    </div>
  );
}
