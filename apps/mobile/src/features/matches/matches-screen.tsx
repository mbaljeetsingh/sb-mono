/**
 * Matches scored on this device (sb:scored:*), newest first. A placeholder for
 * the redesign: one query for every listed id, refreshed on focus.
 */
import { getPreset } from '@sb/engine';
import { useSyncClient, useSyncStatus } from '@sb/sync/react';
import { Link, router, useFocusEffect } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { type MatchListRow, fetchMatches } from '@/data/matches';
import { supabase } from '@/data/supabase';

type ListState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; rows: MatchListRow[] };

export function MatchesScreen() {
  const client = useSyncClient();
  const { total } = useSyncStatus();
  const [list, setList] = useState<ListState>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const ids = await client.listScoredMatchIds();
      setList({ status: 'ready', rows: await fetchMatches(supabase, ids) });
    } catch (error: unknown) {
      console.warn('[matches] load failed', error);
      setList((prev) => (prev.status === 'ready' ? prev : { status: 'error' }));
    }
  }, [client]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-3 p-4"
      data={list.status === 'ready' ? list.rows : []}
      keyExtractor={(row) => row.id}
      ListHeaderComponent={
        <View className="gap-3 pb-2">
          <Link href="/new" asChild>
            <Button size="lg">
              <Icon as={Plus} className="text-primary-foreground" size={18} />
              <Text>New match</Text>
            </Button>
          </Link>
          {total > 0 ? (
            <Text variant="muted">
              {total} {total === 1 ? 'change' : 'changes'} waiting to sync
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={<EmptyState list={list} onRetry={load} />}
      renderItem={({ item }) => <MatchRow row={item} />}
    />
  );
}

function EmptyState({
  list,
  onRetry,
}: {
  list: ListState;
  onRetry: () => void;
}) {
  if (list.status === 'loading') return <ActivityIndicator className="py-8" />;
  if (list.status === 'error')
    return (
      <View className="items-center gap-3 py-8">
        <Text selectable className="text-center text-muted-foreground">
          Couldn't load your matches. Check your connection.
        </Text>
        <Button variant="outline" onPress={onRetry}>
          <Text>Try again</Text>
        </Button>
      </View>
    );
  return (
    <Text className="py-8 text-center text-muted-foreground">
      No matches scored on this device yet.
    </Text>
  );
}

function MatchRow({ row }: { row: MatchListRow }) {
  const title = `${row.team_name_a || 'Side A'} vs ${row.team_name_b || 'Side B'}`;
  const preset = getPreset(row.sport_preset);
  const date = new Date(row.created_at).toLocaleDateString();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/m/${row.id}/control`)}
      className="gap-1 rounded-lg border border-border bg-card p-4 active:bg-accent"
    >
      <Text className="font-semibold">{title}</Text>
      <Text variant="muted">
        {preset.displayName} · {row.is_doubles ? 'Doubles' : 'Singles'} · {date}
        {row.ended_at ? ' · Final' : ''}
      </Text>
    </Pressable>
  );
}
