import { LAST_FORMAT_KEY } from '@sb/sync';

// Every preference key the apps write, in one place (AGENTS.md lists them).
// The event log and the other match data live in @sb/sync's storage keys.

export const prefKeys = {
  deviceId: 'sb:device-id',
  theme: 'sb:theme',
  lastFormat: LAST_FORMAT_KEY,
  recentPlayers: 'sb:recent-players',
  courtColor: 'sb:court-color',
  consolePanel: 'sb:console-panel',
  courtView: 'sb:court-view',
  /** A view-only device's own turn of the court for one match. */
  sidesSwapped: (matchId: string) => `sb:control-sides-swapped:${matchId}`,
  /** The render page's clip anchors for one match. */
  renderAnchors: (matchId: string) => `sb:render-anchors:${matchId}`,
} as const;

/** Per-match keys: dropped when the match is deleted. */
export const matchPrefKeys = (matchId: string): string[] => [
  prefKeys.sidesSwapped(matchId),
  prefKeys.renderAnchors(matchId),
];

/** The operator's own data, cleared when the account is deleted. The device
 *  id, theme, court colours and desktop layout are settings of the device
 *  and stay. */
export const OPERATOR_PREFIXES = [
  prefKeys.recentPlayers,
  prefKeys.lastFormat,
  'sb:control-sides-swapped:',
  'sb:render-anchors:',
] as const;
