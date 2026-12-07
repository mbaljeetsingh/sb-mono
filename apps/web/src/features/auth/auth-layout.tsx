import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { AuthFeatures } from './auth-features';

/**
 * Auth pages: the court panel on the left from md up, the form on the right.
 * There is no header or tab bar here, so Back is the way into the app; both
 * corner controls sit over the form column.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh w-full bg-background md:h-svh">
      <AuthFeatures />
      <div className="flex min-h-svh flex-1 flex-col overflow-y-auto pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:min-h-0">
        <div className="flex items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6 md:pt-6">
          <Button
            variant="ghost"
            className="h-10 rounded-full px-3 text-fg-muted"
            render={<Link to="/" />}
          >
            <ArrowLeft />
            Back
          </Button>
          <ThemeToggle />
        </div>
        <main className="flex flex-1 items-center justify-center px-5 pt-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-8">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>
    </div>
  );
}
