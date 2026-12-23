import { LAST_FORMAT_KEY } from '@sb/sync';

// Every preference key the app writes, in one place (AGENTS.md lists them).
// The event log and the other match data live in @sb/sync's storage keys.

export const prefKeys = {
  deviceId: 'sb:device-id',
  theme: 'sb:theme',
  /** The account last signed in on this device, shown while its session
   *  can't be checked (offline). */
  account: 'sb:account',
  lastFormat: LAST_FORMAT_KEY,
  recentPlayers: 'sb:recent-players',
  /** Clubs this device opened (`{ id, name }`), for /clubs. */
  recentClubs: 'sb:recent-clubs',
  /** The club the last match here was started in (an id, or null): setup
   *  starts in it. */
  lastClub: 'sb:last-club',
  courtColor: 'sb:court-color',
  consolePanel: 'sb:console-panel',
  courtView: 'sb:court-view',
  /** What the player of a match's video shows and plays. */
  videoPlayer: 'sb:video-player',
  /** A view-only device's own turn of the court for one match. */
  sidesSwapped: (matchId: string) => `sb:control-sides-swapped:${matchId}`,
  /** Where a match's video lines up with its log, per file and game. */
  renderAnchors: (matchId: string) => `sb:render-anchors:${matchId}`,
  /** About how many shots a match's rallies had, as counted in its video. */
  rallyShots: (matchId: string) => `sb:rally-shots:${matchId}` as const,
} as const;

/** Per-match keys: dropped when the match is deleted. */
export const matchPrefKeys = (matchId: string): string[] => [
  prefKeys.sidesSwapped(matchId),
  prefKeys.renderAnchors(matchId),
  prefKeys.rallyShots(matchId),
];

/** The operator's own data, cleared when the account is deleted. The device
 *  id, theme, court colours and desktop layout are settings of the device
 *  and stay. */
export const OPERATOR_PREFIXES = [
  prefKeys.account,
  prefKeys.recentPlayers,
  prefKeys.recentClubs,
  prefKeys.lastClub,
  prefKeys.lastFormat,
  'sb:control-sides-swapped:',
  'sb:render-anchors:',
  'sb:rally-shots:',
] as const;
