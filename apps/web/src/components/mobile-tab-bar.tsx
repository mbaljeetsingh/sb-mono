import { Link, useRouterState } from '@tanstack/react-router';
import {
  History,
  House,
  type LucideIcon,
  Menu,
  User,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { MobileMoreSheet } from '@/components/mobile-more-sheet';
import { useHideOnScroll } from '@/hooks/use-hide-on-scroll';
import { useIsTyping } from '@/hooks/use-is-typing';
import {
  type NavTarget,
  isNavActive,
  navTargets,
  signInSearch,
} from '@/lib/nav';
import { cn } from '@/lib/utils';
import { useIsAuthenticated } from '@/stores/auth';
import { useTabBarStore } from '@/stores/tab-bar';

const ICONS: Record<NavTarget['id'], LucideIcon> = {
  home: House,
  history: History,
  clubs: Users,
  account: User,
};

// Home, History, Clubs, Profile (or Sign in), More. The pill's width below
// is one slot.
const SLOT_COUNT = 5;
const MORE_INDEX = SLOT_COUNT - 1;

const SLOT =
  'relative flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-fg-muted transition-colors';

/**
 * Floating pill tab bar for phones, detached from the screen edges. Hides
 * while scrolling down and returns on scroll up. Neutral like the rest of the
 * chrome: the active tab is the foreground colour on a raised pill.
 */
export function MobileTabBar() {
  const location = useRouterState({ select: (state) => state.location });
  const isAuthenticated = useIsAuthenticated();
  const [isMoreOpen, setMoreOpen] = useState(false);
  const isTyping = useIsTyping();
  const isScrolledAway = useHideOnScroll(location.pathname);
  // Out of the keyboard's way; never hidden under an open More sheet.
  const isHidden = (isScrolledAway || isTyping) && !isMoreOpen;

  const setHidden = useTabBarStore((state) => state.setHidden);
  useEffect(() => setHidden(isHidden), [isHidden, setHidden]);

  const tabs = navTargets(isAuthenticated);
  const activeTab = tabs.findIndex((tab) => isNavActive(location, tab));
  const activeSlot = isMoreOpen ? MORE_INDEX : activeTab;

  // The pill remembers its last slot so fading out on a non-tab route doesn't
  // jump it back to Home first.
  const [pillSlot, setPillSlot] = useState(Math.max(activeSlot, 0));
  if (activeSlot >= 0 && activeSlot !== pillSlot) setPillSlot(activeSlot);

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
          'fixed right-3 bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)-0.75rem))] left-3 z-40 h-14 rounded-full border border-border bg-background/85 shadow-lg shadow-black/10 backdrop-blur-xl transition-transform duration-300 ease-out motion-reduce:transition-none md:hidden',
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
            <div className="mx-1.5 h-full rounded-full bg-secondary" />
          </div>

          {tabs.map((tab, index) => {
            const Icon = ICONS[tab.id];
            return (
              <Link
                key={tab.id}
                to={tab.to}
                search={
                  tab.to === '/auth/signin' ? signInSearch(location) : undefined
                }
                aria-current={index === activeTab ? 'page' : undefined}
                className={cn(
                  SLOT,
                  index === activeSlot && 'font-semibold text-foreground'
                )}
              >
                <Icon className="size-5" />
                <span className="text-[11px] font-medium">{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className={cn(SLOT, isMoreOpen && 'text-foreground')}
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
