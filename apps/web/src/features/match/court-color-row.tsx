import { Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { courtColorVariant, courtColorVariants } from '@/lib/court-colors';
import type { SportId } from '@/lib/sports';
import { ROW_ACTION, SheetRow } from './sheet-row';

export type CourtColorPick = {
  sport: SportId;
  /** This device's pick for the sport; the sport's default when unset. */
  value: string | undefined;
  onPick: (variantId: string) => void;
};

/** The mat colour on this device's court; other screens keep their own. */
export function CourtColorRow({ sport, value, onPick }: CourtColorPick) {
  const current = courtColorVariant(sport, value);
  return (
    <SheetRow
      icon={<Palette />}
      title="Court colour"
      hint="On this device only"
      action={
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="secondary" className={ROW_ACTION} />}
          >
            <Swatch color={current.mat} />
            {current.label}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={current.id} onValueChange={onPick}>
              {courtColorVariants[sport].map((variant) => (
                <DropdownMenuRadioItem
                  key={variant.id}
                  value={variant.id}
                  closeOnSelect
                >
                  <Swatch color={variant.mat} />
                  {variant.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    />
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      className="size-3 rounded-full border border-border-strong"
      style={{ background: color }}
    />
  );
}
