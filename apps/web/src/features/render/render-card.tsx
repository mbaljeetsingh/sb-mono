import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A titled panel on the render page; the title is optional. */
export function RenderCard({
  title,
  aside,
  children,
  className,
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-3xl bg-card p-4 sm:p-5', className)}>
      {(title || aside) && (
        <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}
