import { gameSheets, unitNoun } from '@sb/engine';
import { router } from 'expo-router';
import { Plus, Repeat2, Settings2, Share2, Undo2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { MatchSheet } from '@/features/match/match-sheet';
import { shareLink } from '@/features/match/share-link';
import { SheetCard } from '@/features/viewer/rally-sheet-card';
import { ScoreCard } from '@/features/viewer/score-card';
import { BigButton, PillText, ScreenTop } from '@/features/viewer/screen-top';
import { useMatchView } from '@/features/viewer/use-match-view';
import { matchLinks } from '@/lib/match-links';
import { ResultTitle } from './result-title';

/**
 * /m/[id] once the match is over: who won, the games, the score sheet of
 * every game from the event log, then Rematch and Share.
 */
export function ResultScreen({
  matchId,
  onBackToCourt,
}: {
  matchId: string;
  /** The scoring device: back to the court, to undo or correct. */
  onBackToCourt?: () => void;
}) {
  const view = useMatchView(matchId);
  const { match, who, sport } = view;
  const { state, config, events, preset } = match;
  const [isSheetOpen, setSheetOpen] = useState(false);
  const sheets = useMemo(
    () => gameSheets(events, preset.reducer, config, who),
    [events, preset.reducer, config, who]
  );
  const share = () => void shareLink(matchLinks(matchId).hub, view.title);

  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={['top', 'left', 'right']}
    >
      <ScrollView contentContainerClassName="gap-5 px-4 pt-2 pb-10">
        <ScreenTop
          pill={<PillText>Final</PillText>}
          action={{
            icon: Settings2,
            label: 'Match settings and links',
            onPress: () => setSheetOpen(true),
          }}
        />
        <ResultTitle view={view} state={state} />
        <ScoreCard
          state={state}
          sport={sport}
          unit={unitNoun(config)}
          names={{ A: who.team('A'), B: who.team('B') }}
          current={{ A: view.scores.a, B: view.scores.b }}
        />
        <View className="flex-row gap-3">
          <BigButton
            icon={Repeat2}
            label="Rematch"
            variant="primary"
            onPress={() =>
              router.dismissTo({ pathname: '/', params: { rematch: matchId } })
            }
          />
          <BigButton icon={Share2} label="Share result" onPress={share} />
        </View>
        {sheets.length > 0 && (
          <View className="gap-3">
            <Text accessibilityRole="header" className="text-lg font-bold">
              Match record
            </Text>
            {sheets.map((sheet) => (
              <SheetCard key={sheet.title} sheet={sheet} />
            ))}
          </View>
        )}
        <View className="flex-row flex-wrap justify-center gap-2">
          <BigButton
            icon={Plus}
            label="New match"
            variant="ghost"
            onPress={() => router.dismissTo('/')}
          />
          {onBackToCourt && (
            <BigButton
              icon={Undo2}
              label="Back to the court"
              variant="ghost"
              onPress={onBackToCourt}
            />
          )}
        </View>
      </ScrollView>
      <MatchSheet
        matchId={matchId}
        isOpen={isSheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </SafeAreaView>
  );
}
