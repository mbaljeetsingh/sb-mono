import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * One settings group on the profile: a heading and a line of why outside,
 * the controls on a card below, the way the More sheet groups its rows.
 */
export function ProfileSection({
  id,
  title,
  description,
  children,
  className,
  isBare = false,
}: {
  id: string;
  title: string;
  description: ReactNode;
  children: ReactNode;
  className?: string;
  /** Children bring their own cards (a list of them), so no wrapper. */
  isBare?: boolean;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <header className="px-1">
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-fg-muted">{description}</p>
      </header>
      <div
        className={cn(!isBare && 'rounded-3xl bg-card p-4 sm:p-5', className)}
      >
        {children}
      </div>
    </section>
  );
}
