import { Link } from '@tanstack/react-router';
import { GitHubIcon } from '@/components/brand-icons';
import { GetTheApp } from '@/components/get-the-app';
import { cn } from '@/lib/utils';

export const REPO_URL = 'https://github.com/mbaljeetsingh/sb-mono';

const FOOTER_LINK = 'underline-offset-4 hover:text-foreground hover:underline';

export function AppFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        'mt-12 border-t bg-background/60 pt-6 pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] text-sm text-fg-muted sm:pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1rem,env(safe-area-inset-left))]',
        className
      )}
    >
      <GetTheApp className="mx-auto mb-5 w-fit sm:mb-4" />
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 sm:flex-row">
        <p className="flex items-center gap-2">
          <span>© {new Date().getFullYear()} Scoreboard</span>
          <span aria-hidden="true">·</span>
          <span>MIT-licensed open source</span>
        </p>
        <nav className="flex items-center gap-4">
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
