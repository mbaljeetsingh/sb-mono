import { Link } from '@tanstack/react-router';
import { cn } from '@/lib/utils';

type LogoSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZES: Record<
  LogoSize,
  { gap: string; image: string; text: string; emphasized: string }
> = {
  sm: { gap: 'gap-2', image: 'h-6', text: 'text-sm', emphasized: 'text-base' },
  md: { gap: 'gap-2', image: 'h-8', text: 'text-lg', emphasized: 'text-xl' },
  lg: { gap: 'gap-3', image: 'h-12', text: 'text-xl', emphasized: 'text-2xl' },
  xl: { gap: 'gap-4', image: 'h-16', text: 'text-2xl', emphasized: 'text-3xl' },
};

/** Icon mark + "Scoreboard" wordmark with the build version, linking home. */
export function AppLogo({
  size = 'md',
  isEmphasized = false,
  className,
}: {
  size?: LogoSize;
  isEmphasized?: boolean;
  className?: string;
}) {
  const classes = SIZES[size];
  return (
    <Link
      to="/"
      className={cn(
        'inline-flex items-center font-semibold tracking-tight text-foreground',
        classes.gap,
        className
      )}
    >
      <img
        src="/logo.png"
        alt=""
        className={cn('w-auto rounded-lg', classes.image)}
      />
      <span className="relative">
        <span
          className={cn(
            isEmphasized ? classes.emphasized : classes.text,
            isEmphasized ? 'font-bold' : 'font-medium'
          )}
        >
          Scoreboard
        </span>
        <span className="absolute right-0 -bottom-1.5 text-[9px] leading-none whitespace-nowrap text-fg-muted">
          v{__APP_VERSION__}
        </span>
      </span>
    </Link>
  );
}
