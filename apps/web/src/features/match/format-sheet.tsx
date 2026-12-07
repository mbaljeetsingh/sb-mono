import {
  formatDetail,
  formatHeadline,
  getPreset,
  presetsForSport,
  type ScoringMode,
  type SportPresetId,
  unitNoun,
} from '@sb/engine';
import type { MatchFormat } from '@sb/sync';
import { useMatchRow } from '@sb/sync/react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

const MAX_GAMES_TO_WIN = 6;
const LABEL =
  'mb-2 block text-[11px] font-semibold tracking-[0.06em] text-fg-subtle uppercase';

type FormatSheetProps = {
  matchId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Once play has started, only presets with this scoring mode: switching mode would rescore every rally. */
  scoringLockedTo?: ScoringMode;
};

/** Change a match's scoring preset and length mid-match; the engine recomputes from the log. */
export function FormatSheet({
  matchId,
  open,
  onOpenChange,
  scoringLockedTo,
}: FormatSheetProps) {
  const { format, updateFormat } = useMatchRow(matchId);
  const active = getPreset(format.preset);
  const all = presetsForSport(active.sport);
  const options = scoringLockedTo
    ? all.filter((p) => p.config.scoring === scoringLockedTo)
    : all;
  const noun = unitNoun(active.config);
  const { gamesToWin } = format;

  const change = (patch: Partial<MatchFormat>) =>
    updateFormat(patch).catch((error: unknown) => {
      console.warn('[format-sheet]', error);
      toast.error("Couldn't change the format");
    });
  const setGamesToWin = (n: number) =>
    void change({ gamesToWin: Math.min(MAX_GAMES_TO_WIN, Math.max(1, n)) });

  return (
    <Sheet open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <SheetContent
        side="bottom"
        className="mx-auto max-w-2xl rounded-t-2xl px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader className="px-0 pt-4 pb-2">
          <SheetTitle className="text-lg">Match format</SheetTitle>
          <SheetDescription className="text-xs">
            Change anytime — the score is recomputed from the event log.
            {options.length < all.length &&
              ' Formats that score differently are hidden once play has started.'}
          </SheetDescription>
        </SheetHeader>

        {options.length > 1 && (
          <section className="mb-4">
            <span id="format-scoring" className={LABEL}>
              Scoring
            </span>
            <ToggleGroup
              aria-labelledby="format-scoring"
              variant="outline"
              deselectable={false}
              value={[format.preset]}
              onValueChange={(v: string[]) =>
                v[0] && void change({ preset: v[0] as SportPresetId })
              }
              className={cn('w-full', options.length > 2 && 'grid grid-cols-2')}
            >
              {options.map((p) => (
                <ToggleGroupItem
                  key={p.id}
                  value={p.id}
                  className="h-auto min-h-11 flex-1 flex-col gap-0 py-1.5 whitespace-normal"
                >
                  <span className="text-sm font-semibold">
                    {formatHeadline(p.config)}
                  </span>
                  <span className="text-[10px] font-medium opacity-60">
                    {formatDetail(p.config)}
                  </span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </section>
        )}

        <section>
          <span id="format-length" className={LABEL}>
            Match length
          </span>
          <ToggleGroup
            aria-labelledby="format-length"
            variant="outline"
            deselectable={false}
            value={[gamesToWin === 1 ? 'single' : 'best-of']}
            onValueChange={(v: string[]) =>
              v[0] &&
              setGamesToWin(v[0] === 'single' ? 1 : Math.max(2, gamesToWin))
            }
            className="mb-3 w-full"
          >
            <ToggleGroupItem value="single" className="h-11 flex-1">
              Single {noun}
            </ToggleGroupItem>
            <ToggleGroupItem value="best-of" className="h-11 flex-1">
              Best of {gamesToWin >= 2 ? gamesToWin * 2 - 1 : 3}
            </ToggleGroupItem>
          </ToggleGroup>
          {gamesToWin >= 2 && (
            <div className="flex items-center gap-3 px-1">
              <Button
                variant="outline"
                size="icon"
                aria-label="Decrease best-of"
                disabled={gamesToWin <= 2}
                onClick={() => setGamesToWin(gamesToWin - 1)}
              >
                <Minus />
              </Button>
              <div className="flex-1 text-center">
                <span className="text-base font-semibold">
                  Best of {gamesToWin * 2 - 1}
                </span>
                <span className="mt-0.5 block text-[11px] text-fg-subtle">
                  first to {gamesToWin} {noun}s
                </span>
              </div>
              <Button
                variant="outline"
                size="icon"
                aria-label="Increase best-of"
                disabled={gamesToWin >= MAX_GAMES_TO_WIN}
                onClick={() => setGamesToWin(gamesToWin + 1)}
              >
                <Plus />
              </Button>
            </div>
          )}
        </section>

        <Button
          variant="ghost"
          className="mt-4 w-full"
          onClick={() => onOpenChange(false)}
        >
          Done
        </Button>
      </SheetContent>
    </Sheet>
  );
}
