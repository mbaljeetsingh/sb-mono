import type { ReactNode } from 'react';
import { AppFooter } from '@/components/app-footer';
import { AppHeader } from '@/components/app-header';
import { MobileTabBar } from '@/components/mobile-tab-bar';

/**
 * Header, content, footer (md+) and the floating tab bar (phones), the same on
 * the web and in the app. The bottom padding keeps content clear of the tab
 * bar (h-14 plus its gap).
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <AppHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 pr-[max(0.375rem,env(safe-area-inset-right))] pb-[calc(4.5rem+env(safe-area-inset-bottom))] pl-[max(0.375rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] md:pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:pr-[max(2rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))]">
        {children}
      </main>
      <AppFooter className="hidden md:block" />
      <MobileTabBar />
    </div>
  );
}
