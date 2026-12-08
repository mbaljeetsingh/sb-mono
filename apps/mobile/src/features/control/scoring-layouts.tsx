import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LivePill, GamesPill } from './strip-pills';
import {
  MatchButton,
  MoreButton,
  PointPill,
  type ScoringView,
  StripTitle,
} from './scoring-chrome';
import { ScoringCourt } from './scoring-court';
import { UndoButton } from './undo-button';

// Phones. Portrait: the court runs top to bottom, the game strip above it and
// Undo / Match as the bottom bar. Landscape: the court runs left to right
// with the team rails outside it, Undo under its left end and Match under its
// right; the game-end guard takes their place. Mirrors apps/web's
// compact-layouts.tsx.

export function PortraitLayout({ view }: { view: ScoringView }) {
  const { parts, slots, on } = view;
  return (
    <SafeAreaView className="flex-1" edges={['top', 'bottom', 'left', 'right']}>
      {slots.banner}
      <View className="h-14 flex-row items-center gap-2 px-3">
        <View className="min-w-0 flex-1 flex-row">
          <GamesPill games={parts.completed} unit={parts.unit} latestOnly />
        </View>
        <StripTitle title={parts.title} badges={slots.badges} />
        <View className="flex-1 flex-row items-center justify-end">
          <LivePill {...parts.live} />
          <MoreButton onPress={on.more} />
        </View>
      </View>
      <View className="min-h-0 flex-1 py-1">
        <ScoringCourt
          court={parts.court}
          orientation="portrait"
          rails={parts.rails}
          showPointInRail
          overlay={slots.overlay}
        />
      </View>
      <View className="gap-2 px-4 pt-2 pb-1">
        {slots.guard ?? (
          <>
            <View className="min-h-11">{slots.context}</View>
            <View className="flex-row gap-2.5">
              <UndoButton
                summary={parts.undo}
                onUndo={on.undo}
                onCorrect={on.correct}
                className="flex-1"
              />
              <MatchButton onPress={on.openMatch} />
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

export function LandscapeLayout({ view }: { view: ScoringView }) {
  const { parts, slots, on } = view;
  return (
    <SafeAreaView className="flex-1 px-2" edges={['bottom', 'left', 'right']}>
      {slots.banner}
      <View className="h-12 flex-row items-center justify-between gap-3 px-12">
        <View className="min-w-0 flex-row items-center gap-3">
          <GamesPill games={parts.completed} unit={parts.unit} />
          <StripTitle
            title={parts.title}
            badges={slots.badges}
            className="items-start"
          />
        </View>
        <View className="min-w-0 shrink flex-row items-center gap-2">
          <PointPill pill={parts.pointPill} />
          <LivePill {...parts.live} />
          <MoreButton onPress={on.more} />
        </View>
      </View>
      <ScoringCourt
        court={parts.court}
        orientation="landscape"
        rails={parts.rails}
        overlay={slots.overlay}
        below={
          slots.guard ? (
            // In the flow, not over the court: the guard is there so the
            // scorer can check the score, so the numerals stay readable.
            <View className="pt-1.5">{slots.guard}</View>
          ) : (
            <View className="flex-row items-start gap-2 pt-1.5">
              <UndoButton
                summary={parts.undo}
                onUndo={on.undo}
                onCorrect={on.correct}
                className="w-[46%] max-w-96"
              />
              <View className="min-w-0 flex-1 items-center">
                {slots.context}
              </View>
              <MatchButton onPress={on.openMatch} />
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}
