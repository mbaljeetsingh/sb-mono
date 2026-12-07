import { unitNoun } from '@sb/engine';
import { Share2, Smartphone, Tv } from 'lucide-react-native';
import { Linking, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TeamsHeading } from '@/components/teams-heading';
import { Text } from '@/components/ui/text';
import { shareLink } from '@/features/match/share-link';
import { matchLinks } from '@/lib/match-links';
import { RallySheetCard } from './rally-sheet-card';
import { ScoreCard } from './score-card';
import { BigButton, PillText, ScreenTop } from './screen-top';
import { useMatchView } from './use-match-view';
import { ViewerCourt } from './viewer-court';

/**
 * /m/[id] for everyone but the scorer: the live score, who serves to whom
 * on a small court, the rally sheet, and links to a TV and to share. Read
 * only; "Score on this device" when this phone may take over.
 */
export function ViewerScreen({
  matchId,
  onScoreHere,
}: {
  matchId: string;
  /** Present when this device may score: switches it to the court. */
  onScoreHere?: () => void;
}) {
  const view = useMatchView(matchId);
  const { match, who, sport } = view;
  const { state, config, events, loaded, preset } = match;
  if (!loaded) {
    return (
      <View
        className="flex-1 bg-background"
        accessibilityState={{ busy: true }}
      />
    );
  }
  const urls = matchLinks(matchId);
  const hasStarted = events.some((e) => e.type === 'point');
  const share = () => void shareLink(urls.hub, view.title);

  return (
    <SafeAreaView
      className="flex-1 bg-background"
      edges={['top', 'left', 'right']}
    >
      <ScrollView contentContainerClassName="gap-5 px-4 pt-2 pb-10">
        <ScreenTop
          pill={
            <>
              {hasStarted && <View className="size-2 rounded-full bg-live" />}
              <PillText>
                {hasStarted
                  ? `Live, ${unitNoun(config)} ${state.games.length}`
                  : 'Not started yet'}
              </PillText>
            </>
          }
          action={{ icon: Share2, label: 'Share link', onPress: share }}
        />
        <View className="gap-1">
          <TeamsHeading
            a={who.team('A')}
            b={who.team('B')}
            className="text-[34px] leading-[40px]"
          />
          <Text className="text-[17px] text-muted-foreground">
            {view.description}
            {view.courtLabel ? ` ${view.courtLabel}.` : ''}
          </Text>
        </View>
        <ScoreCard
          state={state}
          sport={sport}
          unit={unitNoun(config)}
          names={{ A: who.team('A'), B: who.team('B') }}
          current={{ A: view.scores.a, B: view.scores.b }}
        />
        <ViewerCourt view={view} state={state} />
        {hasStarted && (
          <RallySheetCard
            events={events}
            reduce={preset.reducer}
            config={config}
            names={who}
          />
        )}
        <View className="flex-row gap-3">
          <BigButton
            icon={Tv}
            label="Show on a TV"
            onPress={() => void Linking.openURL(urls.scoreboard)}
          />
          <BigButton icon={Share2} label="Share link" onPress={share} />
        </View>
        {onScoreHere && (
          <BigButton
            icon={Smartphone}
            label="Score on this device"
            variant="outline"
            onPress={onScoreHere}
          />
        )}
        <Text className="text-center text-sm text-muted-foreground">
          View only. The scorer's phone updates this live.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
