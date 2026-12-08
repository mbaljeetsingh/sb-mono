import {
  ArrowLeftRight,
  House,
  ListChecks,
  MoreHorizontal,
  Palette,
  PencilLine,
  Settings2,
  SunMoon,
} from 'lucide-react';
import { ThemeRadioGroup } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { courtColorVariant, courtColorVariants } from '@/lib/court-colors';
import type { SportId } from '@/lib/sports';

// Everything the scorer needs now and then, kept off the court: ends, score
// correction, the match-events sheet (timeouts, cards, early ends, resets,
// theme), the format, this device's court colour and the app's appearance.

export function MoreMenu({
  sport,
  colorId,
  canScore,
  onPickColor,
  onChangeEnds,
  onCorrect,
  onEvents,
  onFormat,
  onHome,
}: {
  sport: SportId;
  colorId: string | undefined;
  canScore: boolean;
  onPickColor: (variantId: string) => void;
  /** Absent for squash, which has no ends. */
  onChangeEnds?: () => void;
  onCorrect: () => void;
  onEvents: () => void;
  /** Absent when this device may not edit the match row. */
  onFormat?: () => void;
  /** To setup (/), where the next match starts. */
  onHome: () => void;
}) {
  const current = courtColorVariant(sport, colorId).id;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0 rounded-full"
            aria-label="More"
          />
        }
      >
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {onChangeEnds && (
          <DropdownMenuItem onClick={onChangeEnds}>
            <ArrowLeftRight />
            Change ends
          </DropdownMenuItem>
        )}
        {canScore && (
          <>
            <DropdownMenuItem onClick={onCorrect}>
              <PencilLine />
              Correct score
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onEvents}>
              <ListChecks />
              Timeouts, cards and more
            </DropdownMenuItem>
          </>
        )}
        {onFormat && (
          <DropdownMenuItem onClick={onFormat}>
            <Settings2 />
            Format
          </DropdownMenuItem>
        )}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Palette />
            Court colour
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={current} onValueChange={onPickColor}>
              {courtColorVariants[sport].map((variant) => (
                <DropdownMenuRadioItem key={variant.id} value={variant.id}>
                  <span
                    className="size-3 rounded-full border border-border-strong"
                    style={{ background: variant.mat }}
                  />
                  {variant.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <SunMoon />
            Appearance
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <ThemeRadioGroup />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onHome}>
          <House />
          Home
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
