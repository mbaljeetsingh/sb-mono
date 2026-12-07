import { Laptop, Moon, Sun } from 'lucide-react';
import { useId } from 'react';
import { type Theme, useTheme } from '@/components/theme-provider';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

const OPTIONS = [
  { value: 'system', label: 'System', icon: Laptop },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const satisfies readonly {
  value: Theme;
  label: string;
  icon: typeof Sun;
}[];

const isTheme = (value: unknown): value is Theme =>
  OPTIONS.some((option) => option.value === value);

/**
 * Light / Dark / System, a set-once preference: it lives in the More sheet,
 * Profile and the footer, not the header. Broadcast surfaces force light
 * whatever is picked.
 */
export function AppearanceSetting({
  isCompact = false,
  className,
}: {
  /** Icons only, for the footer. */
  isCompact?: boolean;
  className?: string;
}) {
  const { theme, setTheme } = useTheme();
  const labelId = useId();
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <span
        id={labelId}
        className={cn(isCompact ? 'sr-only' : 'text-[15px] font-medium')}
      >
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
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <ToggleGroupItem
            key={value}
            value={value}
            aria-label={label}
            title={label}
          >
            <Icon />
            {!isCompact && label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
