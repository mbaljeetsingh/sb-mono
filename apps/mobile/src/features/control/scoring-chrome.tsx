import type { SideId } from '@sb/engine';
import { router } from 'expo-router';
import { Flag, House, Share2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { ScoringParts } from './use-scoring-parts';

// Pieces both scoring layouts share: the parts they draw, the nodes the
// screen builds once (overlay, banners, the guard), and the handlers.

export type ScoringView = {
  parts: ScoringParts;
  slots: {
    overlay: ReactNode;
    banner: ReactNode;
    badges: ReactNode;
    context: ReactNode;
    /** The game-end bar while a finished game or match awaits the scorer. */
    guard: ReactNode;
  };
  on: {
    undo: () => void;
    correct: () => void;
    /** The match sheet (share, QR, OBS, TV, look, settings). */
    openMatch: () => void;
  };
};

/** Opens the match sheet: share, QR, OBS, TV, look and settings. */
export function MatchButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Match: share, links and settings"
      onPress={onPress}
      className="h-14 flex-row items-center gap-2 rounded-2xl bg-secondary px-4 active:opacity-80"
    >
      <Icon as={Share2} size={20} />
      <Text className="text-[15px] font-semibold">Match</Text>
    </Pressable>
  );
}

/** Back to the start screen; the match carries on from where it stood. */
export function HomeButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Home"
      onPress={() => router.replace('/')}
      hitSlop={6}
      className="size-10 items-center justify-center rounded-full active:bg-accent"
    >
      <Icon as={House} size={20} />
    </Pressable>
  );
}

/** "Game 2", with deuce / interval / set-choice badges under it. */
export function StripTitle({
  title,
  badges,
  className,
}: {
  title: string;
  badges: ReactNode;
  className?: string;
}) {
  return (
    <View className={cn('min-w-0 items-center gap-0.5', className)}>
      <Text numberOfLines={1} className="text-base font-bold">
        {title}
      </Text>
      {badges}
    </View>
  );
}

/** "Game point, Arjun / Ravi" in the team's fill. */
export function PointPill({
  pill,
}: {
  pill: { side: SideId; text: string } | null;
}) {
  if (!pill) return null;
  const isA = pill.side === 'A';
  const tone = isA
    ? 'text-team-a-fill-foreground'
    : 'text-team-b-fill-foreground';
  return (
    <View
      className={cn(
        'h-8 min-w-0 shrink flex-row items-center gap-1.5 rounded-full px-3',
        isA ? 'bg-team-a-fill' : 'bg-team-b-fill'
      )}
    >
      <Icon as={Flag} size={14} className={tone} />
      <Text
        numberOfLines={1}
        className={cn('shrink text-[13px] font-bold', tone)}
      >
        {pill.text}
      </Text>
    </View>
  );
}
