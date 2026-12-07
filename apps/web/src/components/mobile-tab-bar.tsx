import { Link, useRouterState } from '@tanstack/react-router';
import { House, type LucideIcon, Menu, Plus, Trophy, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MobileMoreSheet } from '@/components/mobile-more-sheet';
import { useHideOnScroll } from '@/hooks/use-hide-on-scroll';
import { cn } from '@/lib/utils';
import { useIsAuthenticated } from '@/stores/auth';
import { useTabBarStore } from '@/stores/tab-bar';

type Tab = {
  label: string;
  to: '/' | '/matches' | '/profile' | '/auth/signin';
  icon: LucideIcon;
};

// Home, Matches, the raised New button, Profile, More.
const SLOT_COUNT = 5;
const MORE_INDEX = SLOT_COUNT - 1;

const isActivePath = (pathname: string, to: string) =>
  to === '/'
    ? pathname === '/'
    : pathname === to || pathname.startsWith(`${to}/`);

const SLOT =
  'relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-muted-foreground transition-colors';

/**
 * Floating pill tab bar for phones, detached from the screen edges. Hides
 * while scrolling down and returns on scroll up.
 */
export function MobileTabBar() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const isAuthenticated = useIsAuthenticated();
  const [isMoreOpen, setMoreOpen] = useState(false);
  // Never hidden under an open More sheet.
  const isHidden = useHideOnScroll(pathname) && !isMoreOpen;

  const setHidden = useTabBarStore((state) => state.setHidden);
  useEffect(() => setHidden(isHidden), [isHidden, setHidden]);

  const tabs: [Tab, Tab, Tab] = [
    { label: 'Home', to: '/', icon: House },
    { label: 'Matches', to: '/matches', icon: Trophy },
    isAuthenticated
      ? { label: 'Profile', to: '/profile', icon: User }
      : { label: 'Sign in', to: '/auth/signin', icon: User },
  ];
  // Slot index of each tab: New sits in slot 2.
  const slotOf = (tabIndex: number) => (tabIndex < 2 ? tabIndex : tabIndex + 1);
  const activeTab = tabs.findIndex((tab) => isActivePath(pathname, tab.to));
  const activeSlot = isMoreOpen
    ? MORE_INDEX
    : activeTab >= 0
      ? slotOf(activeTab)
      : -1;

  // The pill remembers its last slot so fading out on a non-tab route doesn't
  // jump it back to Home first.
  const [pillSlot, setPillSlot] = useState(Math.max(activeSlot, 0));
  if (activeSlot >= 0 && activeSlot !== pillSlot) setPillSlot(activeSlot);

  const renderTab = (tab: Tab) => (
    <Link
      key={tab.label}
      to={tab.to}
      className={cn(SLOT, isActivePath(pathname, tab.to) && 'text-primary')}
    >
      <tab.icon className="size-5" />
      <span className="text-[11px] font-medium">{tab.label}</span>
    </Link>
  );

  return (
    <>
      {/*
        Anchored with top: calc(100dvh - height - gap) rather than bottom: dvh
        tracks the dynamic viewport, so the bar stays at the visible bottom
        while the browser toolbar collapses. bottom is the no-dvh fallback.
        Keep h-14 in sync with the content padding in AppShell.
      */}
      <nav
        aria-label="Main"
        inert={isHidden}
        className={cn(
          'fixed right-3 bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)-0.75rem))] left-3 z-40 h-14 rounded-full border border-border bg-background/85 shadow-lg backdrop-blur-xl transition-transform duration-300 ease-out motion-reduce:transition-none md:hidden',
          'top-[calc(100dvh_-_3.5rem_-_max(0.5rem,calc(env(safe-area-inset-bottom)_-_0.75rem)))]',
          isHidden && 'pointer-events-none translate-y-[200%]'
        )}
      >
        <div className="relative flex h-full items-center justify-around">
          <div
            aria-hidden="true"
            className={cn(
              'absolute inset-y-1.5 left-0 w-1/5 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none',
              activeSlot < 0 ? 'opacity-0' : 'opacity-100'
            )}
            style={{ transform: `translateX(${pillSlot * 100}%)` }}
          >
            <div className="mx-1.5 h-full rounded-full bg-primary/10" />
          </div>

          {tabs.slice(0, 2).map(renderTab)}
          <Link
            to="/new"
            aria-label="New match"
            className="relative flex flex-1 items-center justify-center"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-transform active:scale-95">
              <Plus className="size-5" />
            </span>
          </Link>
          {renderTab(tabs[2])}
          <button
            type="button"
            className={cn(SLOT, isMoreOpen && 'text-primary')}
            aria-haspopup="dialog"
            aria-expanded={isMoreOpen}
            onClick={() => setMoreOpen(true)}
          >
            <Menu className="size-5" />
            <span className="text-[11px] font-medium">More</span>
          </button>
        </div>
      </nav>
      <MobileMoreSheet isOpen={isMoreOpen} onOpenChange={setMoreOpen} />
    </>
  );
}
