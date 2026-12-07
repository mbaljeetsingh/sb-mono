import type { ReactNode } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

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
  size?: 'sm' | 'default';
};

/** A single-choice toggle group that always keeps one option pressed. */
export function OptionToggle<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'sm',
}: OptionToggleProps<T>) {
  return (
    <ToggleGroup
      aria-label={label}
      variant="outline"
      size={size}
      value={[value]}
      deselectable={false}
      onValueChange={(next) => {
        const picked = options.find((o) => o.value === next[0]);
        if (picked) onChange(picked.value);
      }}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} aria-label={o.ariaLabel}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
