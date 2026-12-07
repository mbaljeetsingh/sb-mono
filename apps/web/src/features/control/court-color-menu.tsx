import { Check, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { courtColorVariants } from '@/lib/court-colors';
import type { SportId } from '@/lib/sports';
import { cn } from '@/lib/utils';

export function CourtColorMenu({
  sport,
  surfaceClass,
  onPick,
}: {
  sport: SportId;
  surfaceClass: string;
  onPick: (variantId: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Change court color"
          />
        }
      >
        <Palette />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {courtColorVariants[sport].map((variant) => (
          <DropdownMenuItem key={variant.id} onClick={() => onPick(variant.id)}>
            <span
              className={cn(
                'size-3 rounded-full border border-border-strong',
                variant.class
              )}
            />
            {variant.label}
            {surfaceClass === variant.class && <Check className="ml-auto" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
