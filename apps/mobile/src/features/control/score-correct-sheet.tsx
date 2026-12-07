import type { GameScore } from '@sb/engine';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

// Long-press Undo: fix the score by hand. Recorded as one score.correct event,
// so Undo takes it back. Seeded from the score when it opens; games won are
// capped at what the format allows.

const toCount = (raw: string) => Math.max(0, Number.parseInt(raw, 10) || 0);

type CorrectionFormProps = {
  games: GameScore[];
  gamesWon: GameScore;
  gamesToWin: number;
  /** "game", or "set" under tennis scoring where each row is a set. */
  unit: string;
  names: { a: string; b: string };
  onApply: (games: GameScore[], gamesWon: GameScore) => void;
};

export function ScoreCorrectSheet({
  isOpen,
  onClose,
  ...form
}: { isOpen: boolean; onClose: () => void } & CorrectionFormProps) {
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title="Correct the score"
      description="Saved as one correction, so Undo takes it back."
    >
      {isOpen && <CorrectionForm {...form} />}
    </Sheet>
  );
}

function CorrectionForm({
  games,
  gamesWon,
  gamesToWin,
  unit,
  names,
  onApply,
}: CorrectionFormProps) {
  const [rows, setRows] = useState(() =>
    games.map((g) => ({ a: String(g.a), b: String(g.b) }))
  );
  const [won, setWon] = useState(() => ({
    a: String(gamesWon.a),
    b: String(gamesWon.b),
  }));
  const setCell = (i: number, side: 'a' | 'b', value: string) =>
    setRows((current) =>
      current.map((row, j) => (j === i ? { ...row, [side]: value } : row))
    );
  const cap = (raw: string) => Math.min(toCount(raw), gamesToWin);
  const apply = () =>
    onApply(
      rows
        .map((r) => ({ a: toCount(r.a), b: toCount(r.b) }))
        .filter((g) => g.a > 0 || g.b > 0),
      { a: cap(won.a), b: cap(won.b) }
    );
  const word = unit === 'set' ? 'Set' : 'Game';
  const cell = (
    label: string,
    value: string,
    onChange: (v: string) => void
  ) => (
    <Input
      accessibilityLabel={label}
      keyboardType="number-pad"
      value={value}
      onChangeText={onChange}
      selectTextOnFocus
      className="h-14 flex-1 rounded-xl text-center text-2xl font-bold"
    />
  );

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="w-20" />
        <Text
          numberOfLines={1}
          className="flex-1 text-center text-base font-semibold text-team-a-text"
        >
          {names.a || 'Team A'}
        </Text>
        <Text
          numberOfLines={1}
          className="flex-1 text-center text-base font-semibold text-team-b-text"
        >
          {names.b || 'Team B'}
        </Text>
      </View>
      {rows.map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional games
        <View key={i} className="flex-row items-center gap-3">
          <Text className="w-20 text-sm text-muted-foreground">
            {word} {i + 1}
          </Text>
          {cell(`${names.a || 'Team A'}, ${unit} ${i + 1}`, row.a, (v) =>
            setCell(i, 'a', v)
          )}
          {cell(`${names.b || 'Team B'}, ${unit} ${i + 1}`, row.b, (v) =>
            setCell(i, 'b', v)
          )}
        </View>
      ))}
      {gamesToWin > 1 && (
        <View className="flex-row items-center gap-3">
          <Text className="w-20 text-sm text-muted-foreground">
            {unit === 'set' ? 'Sets won' : 'Games won'}
          </Text>
          {cell(`${names.a || 'Team A'} ${unit}s won`, won.a, (v) =>
            setWon({ ...won, a: v })
          )}
          {cell(`${names.b || 'Team B'} ${unit}s won`, won.b, (v) =>
            setWon({ ...won, b: v })
          )}
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={apply}
        className={cn(
          'mt-3 h-14 items-center justify-center rounded-2xl bg-primary active:opacity-90'
        )}
      >
        <Text className="text-base font-semibold text-primary-foreground">
          Apply correction
        </Text>
      </Pressable>
    </View>
  );
}
