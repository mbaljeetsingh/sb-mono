import { joinNames } from '@sb/engine';
import { type MatchMeta, namesInPlay } from '@sb/sync';
import { useMatchRow } from '@sb/sync/react';
import { useState } from 'react';
import { View } from 'react-native';

import { FormButton } from '@/components/form-button';
import { FormField } from '@/components/form-field';
import { SectionLabel } from '@/components/option-group';
import { Sheet } from '@/components/sheet';
import { toast } from '@/components/toast';
import { useRecentPlayers } from '@/lib/recent-players';

type Draft = {
  teamA: string;
  teamB: string;
  a1: string;
  a2: string;
  b1: string;
  b2: string;
  eventName: string;
  round: string;
  category: string;
  courtLabel: string;
};

const fromMeta = (meta: MatchMeta): Draft => ({
  teamA: meta.teamNames.a,
  teamB: meta.teamNames.b,
  ...meta.players,
  eventName: meta.eventName,
  round: meta.round,
  category: meta.category,
  courtLabel: meta.courtLabel,
});

// Doubles edits the four players and rebuilds the joined team names from
// them (one separator for every writer); singles edits the names directly.
const toMeta = (v: Draft, isDoubles: boolean): Partial<MatchMeta> => ({
  teamNames: isDoubles
    ? { a: joinNames(v.a1, v.a2), b: joinNames(v.b1, v.b2) }
    : { a: v.teamA, b: v.teamB },
  players: isDoubles
    ? { a1: v.a1, a2: v.a2, b1: v.b1, b2: v.b2 }
    : { a1: v.teamA, a2: '', b1: v.teamB, b2: '' },
  eventName: v.eventName,
  round: v.round,
  category: v.category,
  courtLabel: v.courtLabel,
});

/**
 * Names and tournament details after creation, as on the web. Edits are a
 * draft committed on Save, so a realtime echo can't change a field mid-typing.
 */
export function SettingsSheet({
  matchId,
  isOpen,
  onClose,
}: {
  matchId: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Players and event"
      description="Changes apply when you tap Save, on every device."
    >
      {isOpen && <SettingsForm matchId={matchId} onDone={onClose} />}
    </Sheet>
  );
}

function SettingsForm({
  matchId,
  onDone,
}: {
  matchId: string;
  onDone: () => void;
}) {
  const { meta, updateMeta } = useMatchRow(matchId);
  const { remember } = useRecentPlayers();
  const { isDoubles } = meta;
  const [draft, setDraft] = useState(() => fromMeta(meta));
  const field = (name: keyof Draft, label: string, placeholder: string) => (
    <FormField
      label={label}
      placeholder={placeholder}
      value={draft[name]}
      onChangeText={(value) => setDraft((d) => ({ ...d, [name]: value }))}
      autoCapitalize="words"
      returnKeyType="next"
      className="min-w-0 flex-1"
    />
  );

  const save = () => {
    // Remembered on Save, so a typo corrected here is offered corrected.
    remember(
      namesInPlay(
        isDoubles,
        [draft.a1, draft.a2, draft.b1, draft.b2],
        [draft.teamA, draft.teamB]
      )
    );
    updateMeta(toMeta(draft, isDoubles)).catch((error: unknown) => {
      console.warn('[settings] save', error);
      toast("Couldn't save the match settings");
    });
    onDone();
  };

  return (
    <View className="gap-6">
      <View className="gap-3">
        <SectionLabel>Names</SectionLabel>
        {isDoubles ? (
          <>
            <View className="flex-row gap-2">
              {field('a1', 'Team A', 'Player 1')}
              {field('a2', 'Partner', 'Player 2')}
            </View>
            <View className="flex-row gap-2">
              {field('b1', 'Team B', 'Player 3')}
              {field('b2', 'Partner', 'Player 4')}
            </View>
          </>
        ) : (
          <>
            {field('teamA', 'Team A', 'Player 1')}
            {field('teamB', 'Team B', 'Player 2')}
          </>
        )}
      </View>
      <View className="gap-3">
        <SectionLabel>Tournament</SectionLabel>
        {field('eventName', 'Event', 'e.g. Club Championship')}
        <View className="flex-row gap-2">
          {field('round', 'Round', 'Quarterfinal')}
          {field('category', 'Category', 'Mixed Doubles')}
        </View>
        {field('courtLabel', 'Court', 'Court 1')}
      </View>
      <View className="flex-row gap-2">
        <FormButton label="Cancel" onPress={onDone} />
        <FormButton label="Save" isPrimary onPress={save} />
      </View>
    </View>
  );
}
