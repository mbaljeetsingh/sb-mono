import { THEME_OPTIONS } from '@/components/appearance-setting';
import { useTheme } from '@/components/theme-provider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** The headers' appearance button (the app header from md, the match
 *  page's on tablets and desktops): its icon is the current choice, and
 *  each click moves to the next, System → Light → Dark. Phones keep the
 *  labelled toggle in the More sheet. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const at = Math.max(
    0,
    THEME_OPTIONS.findIndex((o) => o.value === theme)
  );
  const current = THEME_OPTIONS[at] ?? THEME_OPTIONS[0];
  const next = THEME_OPTIONS[(at + 1) % THEME_OPTIONS.length] ?? current;
  const label = `Appearance: ${current.label}. Switch to ${next.label}`;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      className={cn('rounded-full text-fg-muted', className)}
      onClick={() => setTheme(next.value)}
    >
      <current.icon />
    </Button>
  );
}
