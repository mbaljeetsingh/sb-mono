import type { ReactNode } from 'react';

/** One "This match, anywhere" row: icon, title and hint, then its actions. */
export function HubRow({
  icon,
  title,
  hint,
  actions,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  actions: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-surface p-3">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-fg-muted [&_svg]:size-4">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{title}</span>
          <span className="mt-0.5 block text-xs text-fg-muted">{hint}</span>
        </span>
        {actions}
      </div>
      {children && (
        <div className="mt-3 border-t border-border pt-3">{children}</div>
      )}
    </div>
  );
}
