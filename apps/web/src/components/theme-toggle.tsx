import { isTheme, THEME_OPTIONS } from '@/components/appearance-setting';
import { useTheme } from '@/components/theme-provider';
import { Button } from '@/components/ui/button';
import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

/** The header's appearance button (md and up): its icon is the current
 *  choice, and each click moves to the next, System → Light → Dark. Phones
 *  keep the labelled toggle in the More sheet. */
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

/** System / Light / Dark as menu radio items; the scoring More menu uses it
 *  too. */
export function ThemeRadioGroup() {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenuRadioGroup
      value={theme}
      onValueChange={(value: unknown) => {
        if (isTheme(value)) setTheme(value);
      }}
    >
      {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
        <DropdownMenuRadioItem key={value} value={value}>
          <Icon />
          {label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
