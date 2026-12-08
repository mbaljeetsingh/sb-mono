import { Monitor, Moon, Sun } from 'lucide-react';
import { useId } from 'react';
import { type Theme, useTheme } from '@/components/theme-provider';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

export const THEME_OPTIONS = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const satisfies readonly {
  value: Theme;
  label: string;
  icon: typeof Sun;
}[];

export const isTheme = (value: unknown): value is Theme =>
  THEME_OPTIONS.some((option) => option.value === value);

/**
 * Light / Dark / System, a set-once preference. This toggle sits in the More
 * sheet (phones) and on Profile; the header (md and up) cycles through them
 * (ThemeToggle) and the scoring More menu lists them (ThemeRadioGroup).
 * Broadcast surfaces force light whatever is picked.
 */
export function AppearanceSetting({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const labelId = useId();
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <span id={labelId} className="text-[15px] font-medium">
        Appearance
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        variant="outline"
        size="sm"
        deselectable={false}
        spacing={0}
        value={[theme]}
        onValueChange={(value: string[]) => {
          if (isTheme(value[0])) setTheme(value[0]);
        }}
      >
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
          <ToggleGroupItem
            key={value}
            value={value}
            aria-label={label}
            title={label}
          >
            <Icon />
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
