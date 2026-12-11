import {
  clampGamesToWin,
  formatOptions,
  MAX_GAMES_TO_WIN,
  type ScoringMode,
} from '@sb/engine';
import { gamesToWinOf, type MatchFormat, sportIdFromPreset } from '@sb/sync';
import { useMatchRow } from '@sb/sync/react';
import { BottomSheet, BottomSheetHeader } from '@/components/bottom-sheet';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import {
  FormatChoices,
  type FormatPatch,
} from '@/features/new-match/format-choices';

/** Best of 1, 3, … up to the engine's longest match (best of 11). */
const LONG_MATCHES = Array.from(
  { length: MAX_GAMES_TO_WIN },
  (_, i) => i * 2 + 1
);

type FormatSheetProps = {
  matchId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Once play has started, only presets with this scoring mode: switching mode would rescore every rally. */
  scoringLockedTo?: ScoringMode;
};

/** Change a match's scoring preset and length mid-match, with setup's
 *  toggles; the engine recomputes from the log. */
export function FormatSheet({
  matchId,
  open,
  onOpenChange,
  scoringLockedTo,
}: FormatSheetProps) {
  const { format, meta, updateFormat } = useMatchRow(matchId);
  const { all, options } = formatOptions(format.preset, scoringLockedTo);
  const { gamesToWin } = format;

  const change = (patch: Partial<MatchFormat>) =>
    updateFormat(patch).catch((error: unknown) => {
      console.warn('[format-sheet]', error);
      toast.error("Couldn't change the format");
    });
  const setGamesToWin = (n: number) =>
    void change({ gamesToWin: clampGamesToWin(n) });

  return (
    <BottomSheet
      hasCornerClose
      open={open}
      onOpenChange={onOpenChange}
      className="rounded-t-2xl"
      bodyClassName="px-4"
    >
      <BottomSheetHeader
        size="sm"
        hasClose={false}
        className="pb-2"
        title="Match format"
        description={
          <>
            Change anytime — the score is recomputed from the event log.
            {options.length < all.length &&
              ' Formats that score differently are hidden once play has started.'}
          </>
        }
      />

      <div className="flex flex-col gap-4">
        <FormatChoices
          sport={sportIdFromPreset(format.preset)}
          isDoubles={meta.isDoubles}
          preset={format.preset}
          bestOf={gamesToWin * 2 - 1}
          orientation="horizontal"
          presetOptions={options}
          // Mid-match a match can run longer than setup offers: up to the
          // engine's longest.
          bestOfChoices={LONG_MATCHES}
          onChange={(patch: FormatPatch) => {
            if (patch.preset) void change({ preset: patch.preset });
            if (patch.bestOf) setGamesToWin(gamesToWinOf(patch.bestOf));
          }}
        />
      </div>

      <Button
        variant="ghost"
        className="mt-4 w-full"
        onClick={() => onOpenChange(false)}
      >
        Done
      </Button>
    </BottomSheet>
  );
}
