import { Link } from '@tanstack/react-router';
import { GitHubIcon } from '@/components/brand-icons';
import { AppearanceSetting } from '@/components/appearance-setting';
import { GetTheApp } from '@/components/get-the-app';
import { cn } from '@/lib/utils';

export const REPO_URL = 'https://github.com/mbaljeetsingh/sb-mono';

const FOOTER_LINK =
  'rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring';

/** Quiet page end (md and up): the store badges, legal links and source. */
export function AppFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        'mt-16 border-t pt-8 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] text-sm text-fg-muted lg:pr-[max(2rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))]',
        className
      )}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-foreground">Scoreboard</p>
          <p>Free, MIT-licensed live scoring. © {new Date().getFullYear()}</p>
        </div>
        <GetTheApp />
        <AppearanceSetting isCompact />
        <nav aria-label="Footer" className="flex items-center gap-5">
          <Link to="/privacy" className={FOOTER_LINK}>
            Privacy
          </Link>
          <Link to="/terms" className={FOOTER_LINK}>
            Terms
          </Link>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={cn('flex items-center gap-1.5', FOOTER_LINK)}
          >
            <GitHubIcon className="size-3.5" />
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}
