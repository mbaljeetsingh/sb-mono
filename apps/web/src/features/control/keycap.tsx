import { cn } from '@/lib/utils';

/** A key on the keyboard, for desktop scoring's shortcuts. */
export function Keycap({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        'inline-flex h-6.5 min-w-6.5 items-center justify-center rounded-md bg-foreground px-1.5 font-sans text-[13px] font-extrabold text-background shadow-[0_2px_0_rgb(0_0_0/0.35)]',
        className
      )}
    >
      {children}
    </kbd>
  );
}
