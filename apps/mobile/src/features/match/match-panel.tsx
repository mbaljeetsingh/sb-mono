import { matchDescription } from '@sb/engine';
import type { ThemeSurface } from '@sb/themes-react';
import { lookFor } from '@sb/themes-react/catalog';
import { useMatchRow, useMatchState } from '@sb/sync/react';
import { router } from 'expo-router';
import {
  ArrowLeftRight,
  ListChecks,
  Pencil,
  PencilLine,
  QrCode,
  Settings2,
  Share2,
  Trash2,
  Tv,
} from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { Linking, View } from 'react-native';

import { toast } from '@/components/toast';
import { SectionLabel } from '@/components/option-group';
import { matchLinks } from '@/lib/match-links';
import { sportLabel } from '@/lib/sports';
import { type CourtColorPick, CourtColorRow } from './court-color-row';
import { FormatSheet } from './format-sheet';
import { HandOverRow } from './hand-over-row';
import { LookPills } from './look-pills';
import { ObsRow } from './obs-row';
import { type QrTarget, QrSheet } from './qr-sheet';
import { SettingsSheet } from './settings-sheet';
import { ShareSheet } from './share-sheet';
import { RowAction, SheetRow, TextAction } from './sheet-row';
import { useDeleteMatch } from './use-delete-match';

type Dialog = 'share' | 'settings' | 'format' | null;

// Cards on the page colour: the sheet itself is card-coloured.
const CARD = 'rounded-2xl bg-background px-4';

/**
 * Everything about a match beside the court, in groups: showing the score
 * (the watch link, then TV and OBS, each with its look), scoring (correction,
 * timeouts and cards, the ends on the scorer's court; handing it to another phone), the
 * match itself (names, format, delete) and this device's court colour.
 * Links point at the public web app, never at this phone.
 */
export function MatchPanel({
  matchId,
  onCorrect,
  onEvents,
  onChangeEnds,
  courtColor,
}: {
  matchId: string;
  /** Score correction, on the scorer's court. */
  onCorrect?: () => void;
  /** Timeouts, cards and early ends, likewise. */
  onEvents?: () => void;
  /** Swap the ends any time, beside the court's own Change ends that shows
   *  only when the rules open it. */
  onChangeEnds?: () => void;
  /** This phone's court colour, on the scorer's court. */
  courtColor?: CourtColorPick;
}) {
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
            icon={Share2}
            title="Watch link"
            hint="Anyone with it follows the live score"
            isLast
            action={
              <RowAction
                label="Share"
                accessibilityLabel="Share watch link"
                onPress={() => setDialog('share')}
              />
            }
          />
        </View>
        <View className={`${CARD} gap-3 pb-3`}>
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
              icon={QrCode}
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
          {access.canEditMatch && (
            <LookPills
              surface="scoreboard"
              value={lookFor(theme.scoreboard, 'scoreboard').id}
              onPick={(id) => pickTheme('scoreboard', id)}
            />
          )}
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

      {(onCorrect || onEvents || onChangeEnds || access.isOwner) && (
        <Group label="Scoring">
          <View className={CARD}>
            {onCorrect && (
              <SheetRow
                icon={PencilLine}
                title="Correct score"
                hint="Set the games and points by hand"
                isLast={!onEvents && !onChangeEnds && !access.isOwner}
                onPress={onCorrect}
              />
            )}
            {onEvents && (
              <SheetRow
                icon={ListChecks}
                title="Timeouts, cards and more"
                hint="Retirement, walkover, suspension"
                isLast={!onChangeEnds && !access.isOwner}
                onPress={onEvents}
              />
            )}
            {onChangeEnds && (
              <SheetRow
                icon={ArrowLeftRight}
                title="Change ends"
                hint="Swap the teams' ends on the court"
                isLast={!access.isOwner}
                onPress={onChangeEnds}
              />
            )}
            {access.isOwner && (
              <HandOverRow matchId={matchId} onShowQr={setQr} />
            )}
          </View>
        </Group>
      )}

      {access.canEditMatch && (
        <Group label="Match">
          <View className={CARD}>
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

      {courtColor && (
        <Group label="This device">
          <View className={CARD}>
            <CourtColorRow {...courtColor} />
          </View>
        </Group>
      )}

      <ShareSheet
        matchId={matchId}
        title={`${row.names.teamNames.a || 'Team A'} v ${row.names.teamNames.b || 'Team B'}`}
        isOpen={dialog === 'share'}
        onClose={close}
      />
      <QrSheet target={qr} onClose={() => setQr(null)} />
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
