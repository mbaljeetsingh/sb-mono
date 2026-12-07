/**
 * A bare /new: sport, preset, singles/doubles and names, then the matches row
 * (written as apps/app/pages/new.vue writes it) and on to scoring. A
 * placeholder for the redesign.
 */
import {
  type SportPresetId,
  defaultPresetBySport,
  presetsForSport,
} from '@sb/engine';
import { useSyncClient } from '@sb/sync/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { ulid } from 'ulid';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  type TeamInput,
  buildMatchRow,
  canCreateMatch,
  insertMatch,
} from '@/data/matches';
import { supabase } from '@/data/supabase';
import { SPORTS, type SportId, legalDoubles, sportMeta } from '@/lib/sports';

const EMPTY_TEAM: TeamInput = { p1: '', p2: '' };

export function NewMatchScreen() {
  const client = useSyncClient();
  const [matchId] = useState(ulid);
  const [sport, setSport] = useState<SportId>('badminton');
  const [preset, setPreset] = useState<SportPresetId>('badminton-21');
  const [wantsDoubles, setWantsDoubles] = useState(false);
  const [teamA, setTeamA] = useState(EMPTY_TEAM);
  const [teamB, setTeamB] = useState(EMPTY_TEAM);
  const [isCreating, setIsCreating] = useState(false);

  const isDoubles = legalDoubles(sport, wantsDoubles);
  const meta = sportMeta(sport);
  const showTypeToggle = !meta?.doublesOnly && !meta?.singlesOnly;
  const input = { preset, isDoubles, teamA, teamB };
  const canCreate = canCreateMatch(input) && !isCreating;

  const pickSport = (next: string | undefined) => {
    if (!next) return;
    setSport(next as SportId);
    setPreset(defaultPresetBySport[next] ?? 'badminton-21');
  };

  const create = async () => {
    if (!canCreate) return;
    setIsCreating(true);
    try {
      const { data } = await supabase.auth.getSession();
      await insertMatch(
        supabase,
        buildMatchRow(matchId, {
          ...input,
          ownerId: data.session?.user.id ?? null,
        })
      );
    } catch (error: unknown) {
      console.warn('[new] match insert failed', error);
      setIsCreating(false);
      Alert.alert(
        "Couldn't create match",
        'Check your connection and try again.'
      );
      return;
    }
    // Local bookkeeping only (lists the match on this device); never blocks.
    await client.markCreated(matchId).catch((error: unknown) => {
      console.warn('[new] local match registration failed', error);
    });
    router.replace(`/m/${matchId}/control`);
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-6 p-4"
    >
      <Section label="Sport">
        <ToggleGroup
          type="single"
          variant="outline"
          value={sport}
          onValueChange={pickSport}
          className="flex-wrap"
        >
          {SPORTS.map((s, i) => (
            <ToggleGroupItem
              key={s.id}
              value={s.id}
              isFirst={i === 0}
              isLast={i === SPORTS.length - 1}
            >
              <Text>{s.label}</Text>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Section>

      <Section label="Format">
        <ToggleGroup
          type="single"
          variant="outline"
          value={preset}
          onValueChange={(next) => next && setPreset(next as SportPresetId)}
          className="flex-wrap"
        >
          {presetsForSport(sport).map((p, i, all) => (
            <ToggleGroupItem
              key={p.id}
              value={p.id}
              isFirst={i === 0}
              isLast={i === all.length - 1}
            >
              <Text>{p.displayName}</Text>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Section>

      {showTypeToggle ? (
        <Section label="Type">
          <ToggleGroup
            type="single"
            variant="outline"
            value={isDoubles ? 'doubles' : 'singles'}
            onValueChange={(next) =>
              next && setWantsDoubles(next === 'doubles')
            }
          >
            <ToggleGroupItem value="singles" isFirst className="flex-1">
              <Text>Singles</Text>
            </ToggleGroupItem>
            <ToggleGroupItem value="doubles" isLast className="flex-1">
              <Text>Doubles</Text>
            </ToggleGroupItem>
          </ToggleGroup>
        </Section>
      ) : null}

      <TeamFields
        label="Side A"
        team={teamA}
        isDoubles={isDoubles}
        onChange={setTeamA}
      />
      <TeamFields
        label="Side B"
        team={teamB}
        isDoubles={isDoubles}
        onChange={setTeamB}
      />

      <Button size="lg" disabled={!canCreate} onPress={create}>
        <Text>{isCreating ? 'Creating…' : 'Start match'}</Text>
      </Button>
    </ScrollView>
  );
}

function Section({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View className="gap-2">
      <Label>{label}</Label>
      {children}
    </View>
  );
}

function TeamFields({
  label,
  team,
  isDoubles,
  onChange,
}: {
  label: string;
  team: TeamInput;
  isDoubles: boolean;
  onChange: (team: TeamInput) => void;
}) {
  return (
    <Section label={label}>
      <Input
        placeholder={isDoubles ? 'Player 1' : 'Player'}
        value={team.p1}
        onChangeText={(p1) => onChange({ ...team, p1 })}
        autoCapitalize="words"
        accessibilityLabel={`${label} player 1`}
      />
      {isDoubles ? (
        <Input
          placeholder="Player 2"
          value={team.p2}
          onChangeText={(p2) => onChange({ ...team, p2 })}
          autoCapitalize="words"
          accessibilityLabel={`${label} player 2`}
        />
      ) : null}
    </Section>
  );
}
