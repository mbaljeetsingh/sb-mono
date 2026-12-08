import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// One row of the match sheet: an icon tile, a title and a hint, then either
// its own action (Open, Copy URL) or, when the whole row opens something, a
// chevron.

const ICON =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground [&_svg]:size-5';

function Label({ title, hint }: { title: string; hint: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col text-left">
      <span className="truncate text-base font-semibold">{title}</span>
      <span className="line-clamp-2 text-sm font-normal text-muted-foreground">
        {hint}
      </span>
    </span>
  );
}

export function SheetRow({
  icon,
  title,
  hint,
  action,
  onClick,
  isDestructive = false,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint: ReactNode;
  action?: ReactNode;
  /** The whole row opens something; drawn with a chevron. */
  onClick?: () => void;
  isDestructive?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="border-b border-border py-2 last:border-b-0">
      {onClick ? (
        <Button
          variant="ghost"
          className={cn(
            'h-auto w-full justify-start gap-3 rounded-xl px-0 py-1.5 whitespace-normal hover:bg-transparent',
            isDestructive && 'text-destructive hover:text-destructive'
          )}
          onClick={onClick}
        >
          <span className={cn(ICON, isDestructive && 'text-destructive')}>
            {icon}
          </span>
          <Label title={title} hint={hint} />
          <ChevronRight className="text-muted-foreground" />
        </Button>
      ) : (
        <div className="flex items-center gap-3 py-1.5">
          <span className={ICON}>{icon}</span>
          <Label title={title} hint={hint} />
          {action}
        </div>
      )}
      {children && <div className="pt-1 pb-1.5 pl-14">{children}</div>}
    </li>
  );
}

/** The secondary pill the rows' own actions use. */
export const ROW_ACTION = 'h-11 shrink-0 gap-2 rounded-xl px-4 text-[15px]';
