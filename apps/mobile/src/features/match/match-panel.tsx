import type { ThemeSurface } from '@sb/themes-react';
import { lookFor } from '@sb/themes-react/catalog';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { router } from 'expo-router';
import { Palette, Pencil, Settings2, Trash2, Tv } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { toast } from '@/components/toast';
import { Text } from '@/components/ui/text';
import { matchLinks } from '@/lib/match-links';
import { sportOf } from '@/lib/sports';
import { FormatSheet } from './format-sheet';
import { HandOverRow } from './hand-over-row';
import { LookPills } from './look-pills';
import { LooksSheet } from './looks-sheet';
import { matchDescription } from './match-description';
import { ObsRow } from './obs-row';
import { type QrTarget, QrSheet } from './qr-sheet';
import { SettingsSheet } from './settings-sheet';
import { RowAction, SheetRow, TextAction } from './sheet-row';
import { useDeleteMatch } from './use-delete-match';
import { WatchLinkCard } from './watch-link-card';

type Dialog = 'settings' | 'format' | 'looks' | null;

/**
 * Everything about a match that isn't scoring: the watch link, the TV and
 * OBS links, handing scoring to another phone, the look, names, format and
 * delete. Links point at the public web app, never at this phone.
 */
export function MatchPanel({ matchId }: { matchId: string }) {
  const row = useMatchRow(matchId);
  const { config, events, preset } = useMatchState(matchId);
  const deleteMatch = useDeleteMatch();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [qr, setQr] = useState<QrTarget | null>(null);
  const urls = matchLinks(matchId);
  const { access, meta, theme } = row;
  const { teamNames } = row.names;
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
    <View className="gap-4">
      <WatchLinkCard url={urls.hub} title={`${teamNames.a} v ${teamNames.b}`} />
      <View>
        <SheetRow
          icon={Tv}
          title="TV scoreboard"
          hint="Open on a screen at the venue"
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
        <ObsRow overlayUrl={urls.overlay} />
        {access.canScore && <HandOverRow matchId={matchId} onShowQr={setQr} />}
      </View>

      {access.canEditMatch && (
        <View className="gap-2">
          <Text className="text-sm text-muted-foreground">Overlay look</Text>
          <LookPills
            surface="overlay"
            value={lookFor(theme.overlay, 'overlay').id}
            onPick={(id) => pickTheme('overlay', id)}
          />
        </View>
      )}

      {access.canEditMatch && (
        <View>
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
              sportOf(preset.sport),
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
