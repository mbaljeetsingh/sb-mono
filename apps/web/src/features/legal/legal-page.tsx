import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

// Typography for long-form copy, spelled out because the app doesn't ship
// @tailwindcss/typography. Lines stay under ~70 characters.
const ARTICLE =
  'max-w-[68ch] text-[15px] leading-7 text-foreground/85 [&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:decoration-border-strong [&_a]:underline-offset-4 [&_a:hover]:decoration-foreground [&_code]:rounded-md [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] [&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h2:first-child]:mt-0 [&_h3]:mt-7 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-foreground [&_li]:my-1.5 [&_li]:pl-1 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:marker:text-fg-subtle [&_p]:my-4 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:marker:text-fg-subtle';

export const CONTACT_EMAIL = 'scoreboard@beejaysoft.com';

const PAGES = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/delete-account', label: 'Delete account' },
] as const;

const NAV_LINK =
  'inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-sm font-medium text-fg-muted transition-colors hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-foreground lg:h-10 lg:w-full lg:justify-start';

/**
 * The legal pages share one frame: the three pages as a switcher (pills on
 * phones, a side list from lg), then the title and the article.
 */
export function LegalPage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-8 px-3 pt-5 pb-16 sm:px-0 sm:pt-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
      <aside className="lg:sticky lg:top-[calc(5rem+env(safe-area-inset-top))] lg:self-start">
        <nav
          aria-label="Legal"
          className="-mx-3 flex gap-1 overflow-x-auto px-3 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:px-0"
        >
          {PAGES.map((page) => (
            <Link key={page.to} to={page.to} className={NAV_LINK}>
              {page.label}
            </Link>
          ))}
        </nav>
        <p className="mt-6 hidden px-3.5 text-sm leading-relaxed text-fg-muted lg:block">
          Questions? Email
          <br />
          <ContactLink />
        </p>
      </aside>
      <div className="min-w-0">
        <header className="mb-10 max-w-[68ch] border-b pb-8">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mt-3 text-[15px] text-fg-muted">{subtitle}</p>
        </header>
        <article className={ARTICLE}>{children}</article>
      </div>
    </div>
  );
}

export function ContactLink() {
  return (
    <a
      href={`mailto:${CONTACT_EMAIL}`}
      className="font-medium break-words text-foreground underline decoration-border-strong underline-offset-4"
    >
      {CONTACT_EMAIL}
    </a>
  );
}
