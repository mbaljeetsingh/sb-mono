import { getPreset, type MatchSummary } from '@sb/engine';
import { seriesLabel } from '@sb/sync';
import { router } from 'expo-router';
import { Trash2, Trophy } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { SportIcon } from '@/components/sport-icon';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { gamesToWinIn, type MatchListRow } from '@/data/matches';
import { formatRelativeTime } from '@/lib/relative-time';
import { sportOf } from '@/lib/sports';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { Palette } from '@/theme/colors';

// The sport's accent, not its court surface: the mat colour is too dark to
// read as a foreground.
const ACCENT: Record<string, keyof Palette> = {
  badminton: 'courtBadmintonAccent',
  'table-tennis': 'courtTabletennisAccent',
  tennis: 'courtTennisAccent',
  pickleball: 'courtPickleballAccent',
  padel: 'courtPadelAccent',
  squash: 'courtSquashAccent',
};

/** One past match: sport, names (the winner with a trophy, the loser
 *  receding), when and what, and LIVE or FINAL with the score. */
export function MatchListItem({
  match,
  summary,
  now,
  onDelete,
}: {
  match: MatchListRow;
  summary?: MatchSummary;
  now: Date;
  onDelete: () => void;
}) {
  const colors = useColors();
  const preset = getPreset(match.sport_preset);
  const sport = sportOf(preset.sport);
  const accent = colors[ACCENT[sport] ?? 'courtBadmintonAccent'];
  const nameA = match.team_name_a?.trim() || 'Team A';
  const nameB = match.team_name_b?.trim() || 'Team B';
  const winner = summary?.status === 'final' ? summary.winner : null;
  const gamesToWin = gamesToWinIn(match.config) ?? preset.config.gamesToWin;
  const side = (s: 'A' | 'B') =>
    winner &&
    (s === winner ? 'font-semibold' : 'font-normal text-muted-foreground');
  const meta = [
    formatRelativeTime(match.updated_at, now),
    preset.displayName,
    match.event_name,
    match.court_label,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View className="flex-row items-center rounded-2xl border border-border bg-card pr-1">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${nameA} vs ${nameB}. ${meta}${summary?.scoreline ? `. ${summary.status === 'live' ? 'Live' : 'Final'} ${summary.scoreline}` : ''}`}
        onPress={() => router.push(`/m/${match.id}`)}
        className="min-w-0 flex-1 flex-row items-center gap-3 py-3 pl-4 active:opacity-70"
      >
        <View className="size-9 items-center justify-center overflow-hidden rounded-lg">
          <View
            className="absolute inset-0"
            style={{ backgroundColor: accent, opacity: 0.14 }}
          />
          <SportIcon sport={sport} size={18} color={accent} />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text className="shrink text-[15px] font-medium">
              <Text className={cn('text-[15px]', side('A'))}>{nameA}</Text>
              <Text className="text-[15px] text-muted-foreground"> vs </Text>
              <Text className={cn('text-[15px]', side('B'))}>{nameB}</Text>
            </Text>
            {winner && <Icon as={Trophy} size={14} className="text-success" />}
            {gamesToWin > 1 && (
              <View className="rounded bg-primary/10 px-1.5 py-0.5">
                <Text className="text-[10px] font-bold tracking-wider text-primary">
                  {seriesLabel(gamesToWin)}
                </Text>
              </View>
            )}
          </View>
          <Text numberOfLines={1} className="text-xs text-muted-foreground">
            {meta}
          </Text>
          {summary && summary.status !== 'ready' && (
            <StatusChip summary={summary} />
          )}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Delete ${nameA} vs ${nameB}`}
        onPress={onDelete}
        className="size-11 items-center justify-center rounded-full active:bg-accent"
      >
        <Icon as={Trash2} size={18} className="text-muted-foreground" />
      </Pressable>
    </View>
  );
}

/** LIVE or FINAL with the scoreline beside it. Red only means live. */
function StatusChip({ summary }: { summary: MatchSummary }) {
  const isLive = summary.status === 'live';
  return (
    <View className="mt-1 flex-row items-center gap-2">
      <View
        className={cn(
          'flex-row items-center gap-1.5 rounded-full px-2 py-0.5',
          isLive ? 'bg-live-soft' : 'bg-muted'
        )}
      >
        {isLive && <View className="size-1.5 rounded-full bg-live" />}
        <Text
          className={cn(
            'text-[10px] font-bold tracking-wider',
            isLive ? 'text-live' : 'text-muted-foreground'
          )}
        >
          {isLive ? 'LIVE' : 'FINAL'}
        </Text>
      </View>
      {summary.scoreline && (
        <Text
          style={{ fontVariant: ['tabular-nums'] }}
          className="text-sm font-semibold"
        >
          {summary.scoreline}
        </Text>
      )}
    </View>
  );
}
