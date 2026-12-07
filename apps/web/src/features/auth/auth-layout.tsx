import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { AuthFeatures } from './auth-features';

/**
 * Auth pages: feature carousel on the left from md up, the form on the right.
 * There is no header or tab bar here, so Back is the way into the app; from md
 * up both corner controls sit over the form column, clear of the carousel.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-svh w-full flex-col md:flex-row">
      <Button
        variant="ghost"
        size="sm"
        className="absolute top-[max(1rem,env(safe-area-inset-top))] left-[max(1rem,env(safe-area-inset-left))] z-50 text-muted-foreground md:left-[calc(50%+1rem)]"
        render={<Link to="/" />}
      >
        <ArrowLeft />
        Back
      </Button>
      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-50">
        <ThemeToggle />
      </div>
      <AuthFeatures />
      <div className="flex flex-1 items-center justify-center pt-[max(2rem,env(safe-area-inset-top))] pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1rem,env(safe-area-inset-left))]">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
