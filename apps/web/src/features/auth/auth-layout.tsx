import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { NativeHeader } from '@/components/native-header';
import { Button } from '@/components/ui/button';
import { isNative } from '@/lib/native';
import { cn } from '@/lib/utils';
import { AuthFeatures } from './auth-features';

/**
 * Auth pages: the court panel on the left from md up, the form on the right.
 * There is no header or tab bar here, so Back is the way into the app; both
 * corner controls sit over the form column. The app puts its native-style
 * header there instead.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh w-full bg-background md:h-svh">
      <AuthFeatures />
      {/* The app's header pads for the insets itself, so the column only
          does on the web. */}
      <div
        className={cn(
          'flex min-h-svh flex-1 flex-col overflow-y-auto md:min-h-0',
          !isNative &&
            'pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]'
        )}
      >
        {isNative ? <NativeHeader /> : <WebBack />}
        <main
          className={cn(
            'flex flex-1 items-center justify-center pt-6 pb-[max(2.5rem,env(safe-area-inset-bottom))]',
            isNative ? 'px-safe-or-5 sm:px-safe-or-8' : 'px-5 sm:px-8'
          )}
        >
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>
    </div>
  );
}

function WebBack() {
  return (
    <div className="flex items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6 md:pt-6">
      <Button
        variant="ghost"
        className="h-10 rounded-full px-3 text-fg-muted"
        render={<Link to="/new" />}
      >
        <ArrowLeft />
        Back
      </Button>
    </div>
  );
}
