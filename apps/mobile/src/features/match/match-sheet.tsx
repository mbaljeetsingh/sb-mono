import { matchDescription, standingLine } from '@sb/engine';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { TeamsHeading } from '@/components/teams-heading';
import { Text } from '@/components/ui/text';
import { sportLabel } from '@/lib/sports';
import { MatchPanel } from './match-panel';

type PanelExtras = Omit<Parameters<typeof MatchPanel>[0], 'matchId'>;

/** The match sheet over the court or the result: who's playing, where it
 *  stands, then the panel. */
export function MatchSheet({
  matchId,
  isOpen,
  onClose,
  onClosed,
  ...extras
}: {
  matchId: string;
  isOpen: boolean;
  onClose: () => void;
  onClosed?: () => void;
} & PanelExtras) {
  const { names, meta } = useMatchRow(matchId);
  const { state, config, preset } = useMatchState(matchId);
  const standing = standingLine(state, config);
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      onClosed={onClosed}
      title={
        <View className="gap-1">
          <TeamsHeading
            a={names.teamNames.a || 'Team A'}
            b={names.teamNames.b || 'Team B'}
            className="text-2xl"
          />
          <Text className="text-[15px] text-muted-foreground">
            {matchDescription(sportLabel(preset.sport), meta.isDoubles, config)}
            {standing ? ` ${standing}` : ''}
          </Text>
        </View>
      }
    >
      {isOpen && <MatchPanel matchId={matchId} {...extras} />}
    </Sheet>
  );
}
