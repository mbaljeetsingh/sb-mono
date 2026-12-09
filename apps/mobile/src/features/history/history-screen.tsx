import { router } from 'expo-router';
import { Trophy } from 'lucide-react-native';
import { FlatList, RefreshControl, View } from 'react-native';

import { FormButton } from '@/components/form-button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useDeleteMatch } from '@/features/match/use-delete-match';
import { useNow } from '@sb/app';
import { MatchListItem } from './match-list-item';
import { useMatchList } from './use-match-list';

/** Past matches: this device's, plus the account's when signed in. */
export function HistoryScreen() {
  const list = useMatchList();
  const now = new Date(useNow(60_000));
  const deleteMatch = useDeleteMatch();

  return (
    <FlatList
      data={list.rows}
      keyExtractor={(row) => row.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-2 px-4 pt-2 pb-10"
      refreshControl={
        <RefreshControl
          refreshing={list.isRefreshing}
          onRefresh={list.refresh}
        />
      }
      onEndReached={list.fetchNextPage}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        list.isFetchingNextPage ? (
          <Text className="py-4 text-center text-xs text-muted-foreground">
            Loading…
          </Text>
        ) : undefined
      }
      ListHeaderComponent={
        <View className="gap-2">
          {!list.isSignedIn && list.rows.length > 0 && <DeviceNote />}
          {list.error ? (
            <Text className="pb-2 text-sm text-destructive">
              Couldn't load matches. Pull to try again.
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        list.isLoading ? (
          <Text className="py-8 text-center text-sm text-muted-foreground">
            Loading…
          </Text>
        ) : list.error ? undefined : (
          <EmptyState isSignedIn={list.isSignedIn} />
        )
      }
      renderItem={({ item }) => (
        <MatchListItem
          match={item}
          summary={list.summaries.get(item.id)}
          now={now}
          onDelete={() =>
            deleteMatch(
              item.id,
              `${item.team_name_a || 'Team A'} vs ${item.team_name_b || 'Team B'}`,
              list.reload
            )
          }
        />
      )}
    />
  );
}

function DeviceNote() {
  return (
    <View className="mb-2 rounded-2xl border border-dashed border-border-strong px-3 py-2">
      <Text className="text-xs text-muted-foreground">
        Showing matches scored on this phone.{' '}
        <Text
          accessibilityRole="link"
          onPress={() => router.push('/auth/signin')}
          className="text-xs font-semibold text-foreground underline"
        >
          Sign in
        </Text>{' '}
        to keep them in your account, on any device. Anonymous matches expire
        after 30 days.
      </Text>
    </View>
  );
}

// What a first-time visitor sees, so it carries the real call to action.
function EmptyState({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <View className="items-center gap-4 rounded-3xl border border-dashed border-border-strong px-6 py-12">
      <View className="size-11 items-center justify-center rounded-full bg-muted">
        <Icon as={Trophy} size={20} className="text-muted-foreground" />
      </View>
      <View className="items-center gap-1">
        <Text className="text-sm font-medium">
          {isSignedIn ? 'No matches yet.' : 'No matches on this phone yet.'}
        </Text>
        <Text className="text-center text-xs text-muted-foreground">
          Set up a match and it shows up here, no sign-up needed.
        </Text>
      </View>
      <View className="w-full flex-row">
        <FormButton
          label="Set up your first match"
          isPrimary
          onPress={() => router.dismissTo('/')}
        />
      </View>
    </View>
  );
}
