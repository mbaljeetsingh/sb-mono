import { otherSide, type SideId } from '@sb/engine';
import type { PlayerNames, TeamNames } from '@sb/sync';
import { ArrowRight, Coins, Send, Shield } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { TossResult } from './use-control-actions';

// The courtside toss: who won, serve or receive, and in doubles which partner
// of each pair starts. Ends aren't asked; the Change ends button covers them.

type Pick = { winner?: SideId; serverSide?: SideId; serverSlot?: 1 | 2 };
type Screen = {
  eyebrow?: string;
  title: string;
  hint: string;
  body: ReactNode;
};

export function TossDialog({
  isDoubles,
  teamNames,
  players,
  onCommit,
  onSkip,
}: {
  isDoubles: boolean;
  teamNames: TeamNames;
  players: PlayerNames;
  onCommit: (result: TossResult) => void;
  onSkip: () => void;
}) {
  const [pick, setPick] = useState<Pick>({});
  const team = (side: SideId) =>
    teamNames[side === 'A' ? 'a' : 'b'] || `Team ${side}`;
  const pair = (side: SideId) =>
    (side === 'A' ? [players.a1, players.a2] : [players.b1, players.b2]).map(
      (name, i) => name || `Player ${i + 1}`
    );
  const step = !pick.winner
    ? 0
    : !pick.serverSide
      ? 1
      : pick.serverSlot === undefined
        ? 2
        : 3;

  const choose = (winner: SideId, choice: 'serve' | 'receive') => {
    const serverSide = choice === 'serve' ? winner : otherSide(winner);
    if (isDoubles) setPick({ winner, serverSide });
    else onCommit({ serverSide });
  };
  const back = () =>
    setPick(
      step === 1
        ? {}
        : step === 2
          ? { winner: pick.winner }
          : { ...pick, serverSlot: undefined }
    );

  const partnerScreen = (
    role: 'server' | 'receiver',
    serverSide: SideId
  ): Screen => {
    const side = role === 'server' ? serverSide : otherSide(serverSide);
    return {
      eyebrow: `${team(side)} ${role === 'server' ? 'serves' : 'receives'}`,
      title: role === 'server' ? 'Who serves first?' : 'Who receives first?',
      hint:
        role === 'server'
          ? 'Tap the player who delivers the first serve.'
          : 'Tap the player diagonally across from the server.',
      body: pair(side).map((name, i) => {
        const slot = (i + 1) as 1 | 2;
        return (
          <Choice
            key={slot}
            label={name}
            onPress={() =>
              role === 'server'
                ? setPick({ ...pick, serverSlot: slot })
                : onCommit({
                    serverSide,
                    serverSlot: pick.serverSlot,
                    receiverSlot: slot,
                  })
            }
          />
        );
      }),
    };
  };

  const { winner, serverSide } = pick;
  const screen: Screen = !winner
    ? {
        title: 'Who won the toss?',
        hint: 'Flip a coin courtside, then tap the winner.',
        body: (['A', 'B'] as const).map((side) => (
          <Choice
            key={side}
            label={team(side)}
            tone={side}
            onPress={() => setPick({ winner: side })}
          />
        )),
      }
    : !serverSide
      ? {
          eyebrow: `${team(winner)} won`,
          title: 'What did they choose?',
          hint: 'Serve, or receive first?',
          body: (
            <View className="flex-row gap-3">
              <BigChoice
                icon={Send}
                label="Serve"
                onPress={() => choose(winner, 'serve')}
              />
              <BigChoice
                icon={Shield}
                label="Receive"
                onPress={() => choose(winner, 'receive')}
              />
            </View>
          ),
        }
      : partnerScreen(step === 2 ? 'server' : 'receiver', serverSide);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onSkip}>
      <View className="flex-1 items-center justify-center bg-black/60 px-4">
        <View className="w-full max-w-md gap-5 rounded-3xl border border-border bg-card p-6">
          <View className="gap-1.5">
            <View className="flex-row items-center gap-2">
              <Icon as={Coins} size={16} className="text-muted-foreground" />
              <Text
                numberOfLines={1}
                className="shrink text-sm text-muted-foreground"
              >
                Toss, step {step + 1} of {isDoubles ? 4 : 2}
                {screen.eyebrow ? (
                  <Text className="text-sm font-medium">
                    {' '}
                    · {screen.eyebrow}
                  </Text>
                ) : null}
              </Text>
            </View>
            <Text className="text-2xl font-bold" accessibilityRole="header">
              {screen.title}
            </Text>
            <Text className="text-[15px] text-muted-foreground">
              {screen.hint}
            </Text>
          </View>
          <View className="gap-3">{screen.body}</View>
          <View className="flex-row justify-between">
            {step > 0 ? <Ghost label="Back" onPress={back} /> : <View />}
            <Ghost label="Skip toss" onPress={onSkip} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Choice({
  label,
  tone,
  onPress,
}: {
  label: string;
  tone?: SideId;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={cn(
        'flex-row items-center justify-between gap-3 rounded-2xl bg-secondary px-5 active:opacity-80',
        tone ? 'h-20' : 'h-16'
      )}
    >
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        {tone && (
          <View
            className={cn(
              'h-10 w-1.5 rounded-full',
              tone === 'A' ? 'bg-team-a-fill' : 'bg-team-b-fill'
            )}
          />
        )}
        <Text numberOfLines={1} className="shrink text-lg font-semibold">
          {label}
        </Text>
      </View>
      {tone && <Icon as={ArrowRight} size={20} />}
    </Pressable>
  );
}

function BigChoice({
  icon,
  label,
  onPress,
}: {
  icon: typeof Send;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="h-28 flex-1 items-center justify-center gap-2 rounded-2xl bg-secondary active:opacity-80"
    >
      <Icon as={icon} size={28} />
      <Text className="text-lg font-semibold">{label}</Text>
    </Pressable>
  );
}

function Ghost({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="h-11 justify-center rounded-xl px-4 active:bg-accent"
    >
      <Text className="text-sm font-medium">{label}</Text>
    </Pressable>
  );
}
