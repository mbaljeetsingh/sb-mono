import {
  type RacquetConfig,
  type RacquetEvent,
  type RallySheet,
  rallySheet,
  type Reduce,
  type SideId,
} from '@sb/engine';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const MIN_COLUMNS = 24;
const CELL = 36;
const NUMS = { fontVariant: ['tabular-nums' as const] };

/** The live game's score sheet, rally by rally. */
export function RallySheetCard({
  events,
  reduce,
  config,
  names,
}: {
  events: readonly RacquetEvent[];
  reduce: Reduce;
  config: RacquetConfig;
  names: {
    team: (side: SideId) => string;
    player: (side: SideId, slot: 1 | 2) => string;
  };
}) {
  const sheet = useMemo(
    () => rallySheet(events, reduce, config, names),
    [events, reduce, config, names]
  );
  return <SheetCard sheet={sheet} />;
}

/** One game's sheet, drawn: names down the left, a column per rally that
 *  scrolls to keep the latest in view. Also the finished match's record. */
export function SheetCard({ sheet }: { sheet: RallySheet }) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [viewWidth, setViewWidth] = useState(0);
  const columns = Math.max(sheet.marks.length + 1, MIN_COLUMNS);
  // Scrolled, the left edge lands on a column line, not through the middle
  // of a number.
  const overflow = columns * CELL - viewWidth;
  const tail =
    viewWidth && overflow > 0 ? (CELL - (overflow % CELL)) % CELL : 0;
  // Bring the latest rally and the next empty column into view, no further:
  // the sheet pads to MIN_COLUMNS, and scrolling to its very end hid the
  // first rallies of a game behind empty columns.
  const shown = (sheet.marks.length + 1) * CELL;
  const follow = () => {
    if (!viewWidth) return;
    scroller.current?.scrollTo({
      x: Math.ceil(Math.max(0, shown - viewWidth) / CELL) * CELL,
      animated: false,
    });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: follow reads only these
  useEffect(follow, [shown, viewWidth]);
  const teamBreak = sheet.rows.findIndex((r) => r.side === 'B');
  const rowClass = (r: number) =>
    cn(
      'h-8 flex-row items-center',
      r === teamBreak && 'border-t border-border'
    );

  return (
    <View className="gap-2 rounded-2xl bg-card px-4 pt-3 pb-4">
      <Text accessibilityRole="header" className="text-base font-bold">
        {sheet.title}
      </Text>
      <View className="flex-row">
        <View>
          {sheet.rows.map((row, r) => (
            <View
              key={`${row.side}${r}`}
              className={cn(rowClass(r), 'gap-2 pr-3')}
            >
              <View
                className={cn(
                  'h-5 w-1 rounded-full',
                  row.side === 'A' ? 'bg-team-a-fill' : 'bg-team-b-fill'
                )}
              />
              <Text
                numberOfLines={1}
                className="max-w-28 text-[15px] font-semibold"
              >
                {row.name}
              </Text>
              <Text className="w-5 text-center text-[15px] font-semibold text-muted-foreground">
                {row.start}
              </Text>
            </View>
          ))}
        </View>
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => setViewWidth(e.nativeEvent.layout.width)}
          onContentSizeChange={follow}
          contentContainerStyle={{ paddingRight: tail }}
          className="flex-1"
        >
          <View>
            {sheet.rows.map((row, r) => (
              <View key={`${row.side}${r}`} className={rowClass(r)}>
                {Array.from({ length: columns }, (_, c) => {
                  const mark = sheet.marks[c];
                  return (
                    <Text
                      // biome-ignore lint/suspicious/noArrayIndexKey: grid cells are positional
                      key={c}
                      style={[NUMS, { width: CELL }]}
                      className={cn(
                        'h-8 border-l border-border/60 text-center text-[15px] leading-8 font-bold',
                        row.side === 'A'
                          ? 'text-team-a-text'
                          : 'text-team-b-text'
                      )}
                    >
                      {mark?.row === r ? mark.text : ''}
                    </Text>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}
