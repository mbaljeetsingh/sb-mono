import { matchDescription } from '@sb/engine';
import type { ThemeSurface } from '@sb/themes-react';
import { lookFor } from '@sb/themes-react/catalog';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { router } from 'expo-router';
import { Palette, Pencil, Settings2, Trash2, Tv } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Linking, View } from 'react-native';

import { toast } from '@/components/toast';
import { SectionLabel } from '@/components/option-group';
import { matchLinks } from '@/lib/match-links';
import { sportLabel } from '@/lib/sports';
import { FormatSheet } from './format-sheet';
import { HandOverRow } from './hand-over-row';
import { LookPills } from './look-pills';
import { LooksSheet } from './looks-sheet';
import { ObsRow } from './obs-row';
import { type QrTarget, QrSheet } from './qr-sheet';
import { SettingsSheet } from './settings-sheet';
import { RowAction, SheetRow, TextAction } from './sheet-row';
import { useDeleteMatch } from './use-delete-match';

type Dialog = 'settings' | 'format' | 'looks' | null;

// Cards on the page colour: the sheet itself is card-coloured.
const CARD = 'rounded-2xl bg-background px-4';

/**
 * Everything about a match beside the court, in three groups: showing the
 * score (TV, OBS with its look), scoring (handing it to another phone) and
 * the match itself (looks, names, format, delete). The watch link is Share,
 * beside the sheet's Close. Links point at the public web app, never at
 * this phone.
 */
export function MatchPanel({ matchId }: { matchId: string }) {
  const row = useMatchRow(matchId);
  const { config, events, preset } = useMatchState(matchId);
  const deleteMatch = useDeleteMatch();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [qr, setQr] = useState<QrTarget | null>(null);
  const urls = matchLinks(matchId);
  const { access, meta, theme } = row;
  const close = () => setDialog(null);
  const pickTheme = (surface: ThemeSurface, id: string) =>
    void row.updateTheme({ [surface]: id }).catch((error: unknown) => {
      console.warn('[match] theme', error);
      toast("Couldn't change the look");
    });
  const label = [meta.teamNames.a, meta.teamNames.b].every(Boolean)
    ? `${meta.teamNames.a} vs ${meta.teamNames.b}`
    : undefined;

  return (
    <View className="gap-6">
      <Group label="Show the score">
        <View className={CARD}>
          <SheetRow
            icon={Tv}
            title="TV scoreboard"
            hint="Open on a screen at the venue"
            isLast
            action={
              <RowAction
                label="Open"
                accessibilityLabel="Open TV scoreboard"
                onPress={() => void Linking.openURL(urls.scoreboard)}
              />
            }
          >
            <TextAction
              label="Show its QR code"
              onPress={() =>
                setQr({
                  url: urls.scoreboard,
                  title: 'TV scoreboard',
                  description:
                    'Scan from a TV or tablet to show the live scoreboard.',
                })
              }
            />
          </SheetRow>
        </View>
        <View className={CARD}>
          <ObsRow overlayUrl={urls.overlay}>
            {access.canEditMatch && (
              <LookPills
                surface="overlay"
                value={lookFor(theme.overlay, 'overlay').id}
                onPick={(id) => pickTheme('overlay', id)}
              />
            )}
          </ObsRow>
        </View>
      </Group>

      {access.isOwner && (
        <Group label="Scoring">
          <View className={CARD}>
            <HandOverRow matchId={matchId} onShowQr={setQr} />
          </View>
        </Group>
      )}

      {access.canEditMatch && (
        <Group label="Match">
          <View className={CARD}>
            <SheetRow
              icon={Palette}
              title="All looks"
              hint={`TV: ${lookFor(theme.scoreboard, 'scoreboard').name}`}
              onPress={() => setDialog('looks')}
            />
            <SheetRow
              icon={Pencil}
              title="Players and event"
              hint="Names, event, round and court"
              onPress={() => setDialog('settings')}
            />
            <SheetRow
              icon={Settings2}
              title="Format"
              hint={matchDescription(
                sportLabel(preset.sport),
                meta.isDoubles,
                config
              )}
              onPress={() => setDialog('format')}
            />
            <SheetRow
              icon={Trash2}
              title="Delete match"
              hint="Removes it for everyone"
              isDestructive
              isLast
              onPress={() =>
                deleteMatch(matchId, label, () => router.dismissTo('/'))
              }
            />
          </View>
        </Group>
      )}

      <QrSheet target={qr} onClose={() => setQr(null)} />
      <LooksSheet
        isOpen={dialog === 'looks'}
        onClose={close}
        value={{
          overlay: lookFor(theme.overlay, 'overlay').id,
          scoreboard: lookFor(theme.scoreboard, 'scoreboard').id,
        }}
        onPick={pickTheme}
      />
      <SettingsSheet
        matchId={matchId}
        isOpen={dialog === 'settings'}
        onClose={close}
      />
      <FormatSheet
        matchId={matchId}
        isOpen={dialog === 'format'}
        onClose={close}
        scoringLockedTo={
          events.some((e) => e.type === 'point') ? config.scoring : undefined
        }
      />
    </View>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View>
      <SectionLabel>{label}</SectionLabel>
      <View className="gap-3">{children}</View>
    </View>
  );
}
