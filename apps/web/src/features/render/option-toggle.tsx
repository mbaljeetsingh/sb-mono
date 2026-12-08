import type { ReactNode } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

type Option<T extends string> = {
  value: T;
  label: ReactNode;
  ariaLabel?: string;
};

type OptionToggleProps<T extends string> = {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  /** Stretch to the container, items sharing the width. */
  isFull?: boolean;
  className?: string;
};

/** A segmented choice, sized like the setup screen's format toggles. */
export function OptionToggle<T extends string>({
  label,
  value,
  options,
  onChange,
  isFull = false,
  className,
}: OptionToggleProps<T>) {
  return (
    <ToggleGroup
      aria-label={label}
      variant="outline"
      spacing={0}
      value={[value]}
      deselectable={false}
      onValueChange={(next) => {
        const picked = options.find((o) => o.value === next[0]);
        if (picked) onChange(picked.value);
      }}
      className={cn(isFull && 'w-full', className)}
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          aria-label={o.ariaLabel}
          className={cn('h-10 px-3.5 font-semibold', isFull && 'flex-1')}
        >
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
