import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';

/**
 * Stand-in for a screen not yet ported from apps/app, so links to it type-check
 * and resolve. Each use is replaced when its feature lands.
 */
export function PlaceholderScreen({ title }: { title: string }) {
  return (
    <div className="flex min-h-[60svh] flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="max-w-sm text-sm text-fg-muted">
        This screen is still being ported to the new app.
      </p>
      <Button variant="ghost" render={<Link to="/" />}>
        Go to home
      </Button>
    </div>
  );
}
