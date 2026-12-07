import type { RacquetState } from '@sb/engine';
import type { MatchEvent } from '@sb/sync';
import { ArrowUpDown, Columns3, Rows3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SportId } from '@/lib/sports';
import { completedGames, stripLabel } from './control-derive';
import { CourtColorMenu } from './court-color-menu';
import { IntervalBadge } from './interval-badge';
import type { ControlLayout } from './use-control-prefs';

const BADGE =
  'rounded-sm bg-warning-soft px-2 py-0.5 text-[11px] font-bold tracking-wider text-warning uppercase';

// Where-are-we strip: game number, finished games, the scoreline's states
// (deuce, interval, squash set choice), the ends-change cue and screen prefs.
export function ControlStrip({
  state,
  events,
  unit,
  setChoiceAt,
  formatLabel,
  onFormat,
  isEndsChangeDue,
  onChangeEnds,
  sport,
  surfaceClass,
  onPickColor,
  layout,
  onToggleLayout,
}: {
  state: RacquetState;
  events: readonly MatchEvent[];
  unit: string;
  setChoiceAt: number;
  formatLabel: string;
  /** Absent when this device may not edit the match row. */
  onFormat?: () => void;
  isEndsChangeDue: boolean;
  onChangeEnds: () => void;
  sport: SportId;
  surfaceClass: string;
  onPickColor: (variantId: string) => void;
  layout: ControlLayout;
  onToggleLayout?: () => void;
}) {
  const label = stripLabel(state, unit);
  const isStacked = layout === 'stacked';
  return (
    <div className="flex h-9 items-center justify-between gap-2 border-b border-border bg-background/80 px-3 text-xs text-fg-muted backdrop-blur-sm">
      <span className="flex min-w-0 items-center gap-2 overflow-hidden">
        {label && (
          <span className="shrink-0 text-[11px] font-bold tracking-wider text-foreground uppercase">
            {label}
          </span>
        )}
        {completedGames(state).map((g, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: games are positional
            key={i}
            className="inline-flex shrink-0 items-baseline gap-1 font-mono tabular-nums"
          >
            <span className="text-[10px] font-bold text-fg-subtle uppercase">
              G{i + 1}
            </span>
            <span className="score">{g.a}</span>
            <span className="opacity-40">–</span>
            <span className="score">{g.b}</span>
          </span>
        ))}
      </span>
      <div className="flex shrink-0 items-center gap-2">
        {state.isDeuce && <span className={BADGE}>Deuce</span>}
        {state.atInterval && <IntervalBadge events={events} />}
        {state.gameTarget && !state.betweenGames && !state.matchOver && (
          <span className={BADGE}>
            {state.gameTarget === setChoiceAt + 2 ? 'Set two' : 'Set one'} · to{' '}
            {state.gameTarget}
          </span>
        )}
        {isEndsChangeDue && (
          <Button variant="secondary" size="xs" onClick={onChangeEnds}>
            <ArrowUpDown />
            Change ends
          </Button>
        )}
        {onFormat ? (
          <Button
            variant="link"
            size="xs"
            className="h-auto p-0 text-[11px] text-fg-muted"
            onClick={onFormat}
          >
            {formatLabel}
          </Button>
        ) : (
          <span className="text-[11px]">{formatLabel}</span>
        )}
        <CourtColorMenu
          sport={sport}
          surfaceClass={surfaceClass}
          onPick={onPickColor}
        />
        {onToggleLayout && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={
              isStacked
                ? 'Switch to side-by-side layout'
                : 'Switch to stacked layout'
            }
            onClick={onToggleLayout}
          >
            {isStacked ? <Rows3 /> : <Columns3 />}
          </Button>
        )}
      </div>
    </div>
  );
}
