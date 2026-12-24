import {
  type RacquetConfig,
  type SideId,
  type RallySheet,
  rallySheet,
  type Reduce,
} from '@sb/engine';
import type { MatchEvent } from '@sb/sync';
import { useEffect, useMemo, useRef } from 'react';
import { useElementSize } from '@/hooks/use-element-size';
import { cn } from '@/lib/utils';

const MIN_COLUMNS = 24;

/** The longest call in big type: any score ("14 serving 12") and a short name.
 *  "Advantage Muhammad" no longer fits on one line of the card. */
const LONGEST_BIG_CALL = 14;

// The live game's score sheet under the court on tablets and desktops. It
// scrolls to keep the latest rally in view.

export function RallySheetCard({
  events,
  reduce,
  config,
  names,
  className,
}: {
  events: readonly MatchEvent[];
  reduce: Reduce;
  config: RacquetConfig;
  names: {
    team: (side: SideId) => string;
    player: (side: SideId, slot: 1 | 2) => string;
  };
  className?: string;
}) {
  const sheet = useMemo(
    () => rallySheet(events, reduce, config, names),
    [events, reduce, config, names]
  );
  return <SheetCard sheet={sheet} className={className} />;
}

/** One game's sheet, drawn. Also the finished match's record, per game. */
export function SheetCard({
  sheet,
  className,
}: {
  sheet: RallySheet;
  className?: string;
}) {
  const card = useElementSize<HTMLElement>();
  const scroller = useRef<HTMLDivElement>(null);
  const count = sheet.marks.length;
  const columns = Math.max(count + 1, MIN_COLUMNS);
  // Bring the latest rally and the next empty column into view, no further:
  // the sheet pads to MIN_COLUMNS, and scrolling to its very end hid the
  // first rallies of a game behind empty columns. Again when the width
  // changes: a tablet was turned, or the sheet had no room until now.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const shown = ((count + 1) * el.scrollWidth) / columns;
    el.scrollLeft = Math.max(0, shown - el.clientWidth);
  }, [count, columns, card.width]);
  const teamBreak = sheet.rows.findIndex((r) => r.side === 'B');

  return (
    <section
      ref={card.ref}
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-2xl bg-card px-4 pt-3 pb-4 text-card-foreground',
        className
      )}
    >
      <header className="flex items-baseline justify-between gap-4">
        <h2 className="shrink-0 text-base font-bold">{sheet.title}</h2>
        <p className="hidden truncate text-[13px] text-muted-foreground sm:block">
          {sheet.note}
        </p>
      </header>
      <div className="flex min-w-0">
        <div className="flex shrink-0 flex-col">
          {sheet.rows.map((row, r) => (
            <span
              key={`${row.side}${r}`}
              className={cn(
                'flex h-8 items-center gap-2 pr-3 text-[15px] font-semibold',
                r === teamBreak && 'border-t border-border'
              )}
            >
              <span
                className={cn(
                  'h-5 w-1 rounded-full',
                  row.side === 'A' ? 'bg-team-a-fill' : 'bg-team-b-fill'
                )}
              />
              <span className="max-w-28 truncate">{row.name}</span>
              <span className="ml-auto w-5 text-center text-muted-foreground">
                {row.start}
              </span>
            </span>
          ))}
        </div>
        <div
          ref={scroller}
          className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:thin]"
        >
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(2.25rem, 1fr))`,
            }}
          >
            {sheet.rows.flatMap((row, r) =>
              Array.from({ length: columns }, (_, c) => {
                const mark = sheet.marks[c];
                return (
                  <span
                    // Index as key: grid cells are positional
                    key={`${r}-${c}`}
                    className={cn(
                      'flex h-8 items-center justify-center border-l border-border/60 text-[15px] font-bold tabular-nums',
                      r === teamBreak && 'border-t border-t-border',
                      row.side === 'A' ? 'text-team-a-text' : 'text-team-b-text'
                    )}
                  >
                    {mark?.row === r ? mark.text : ''}
                  </span>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** "Umpire's call / 14 serving 12 / Arjun serves to Dev, right court". */
export function CallCard({
  text,
  sentence,
  className,
}: {
  text: string;
  sentence: string;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'flex flex-col justify-center gap-1 rounded-2xl bg-card px-5 py-3 text-card-foreground',
        className
      )}
    >
      <span className="text-sm text-muted-foreground">Umpire's call</span>
      <span
        className={cn(
          'shrink-0 font-extrabold tracking-tight',
          text.length > LONGEST_BIG_CALL
            ? 'line-clamp-3 text-2xl leading-tight'
            : 'text-4xl leading-none'
        )}
      >
        {text}
      </span>
      <span className="truncate text-[15px] text-muted-foreground">
        {sentence}
      </span>
    </section>
  );
}
