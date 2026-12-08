// The built-in looks as data: id, name, description and the surfaces each
// renders on, with no components. The registry pairs these with their React
// components; native apps, which can't render the DOM themes, read the
// catalog alone to offer the looks by name. Order is display order.

import type { ThemeManifest, ThemeSurface } from './types';

const ALL_SPORTS = ['badminton', 'tennis', 'pickleball', 'table-tennis'];

const builtIn = (
  id: string,
  name: string,
  description: string,
  supports: ThemeSurface[],
  supportedSports = ALL_SPORTS
): ThemeManifest => ({
  id,
  name,
  description,
  author: 'Scoreboard core team',
  license: 'AGPL-3.0-only',
  version: '1.0.0',
  supports,
  supportedSports,
  bundleSizeBytes: 0,
});

export const themeCatalog: ThemeManifest[] = [
  builtIn(
    'tour-card',
    'Tour Card',
    'World-tour lower third — boxed per-game cells, code plates, flat broadcast ink.',
    ['overlay']
  ),
  builtIn(
    'score-bug',
    'Score Bug',
    'Compact stacked corner bug (300px) with team codes and game cells — the TV-feed footprint.',
    ['overlay']
  ),
  builtIn(
    'arena-board',
    'Arena Board',
    'Official scoring-table board — row per team, labelled columns, framed digit windows.',
    ['scoreboard']
  ),
  builtIn(
    'vertical-board',
    'Vertical Board',
    'Full-bleed team panels for a tablet propped courtside. Portrait-first, works landscape.',
    ['scoreboard']
  ),
  builtIn(
    'broadcast-classic',
    'Broadcast Classic',
    'ESPN-style lower-third for OBS overlay.',
    ['overlay']
  ),
  builtIn(
    'minimal-bug',
    'Minimal Bug',
    'Tiny corner overlay for understated streams.',
    ['overlay']
  ),
  builtIn(
    'top-ribbon',
    'Top Ribbon',
    'Center-stage scoreboard banner pinned to the top.',
    ['overlay']
  ),
  builtIn(
    'filmable',
    'Filmable',
    'High-contrast scoreboard for tablets/TVs filmed by a camera.',
    ['scoreboard']
  ),
  builtIn(
    'minimal-typographic',
    'Minimal Typographic',
    'Light, editorial, big-number scoreboard.',
    ['scoreboard']
  ),
  builtIn(
    'vertical-stack',
    'Vertical Stack',
    'Bottom-center stacked overlay sized for portrait streams (TikTok / Reels / IG Live).',
    ['overlay']
  ),
  builtIn(
    'scorecard',
    'Scorecard',
    'Tournament-program-style scoreboard with a column per game and per-team rows.',
    ['scoreboard']
  ),
  builtIn(
    'chair',
    'Chair',
    'The view from the umpire’s chair: ring-bound flip cards, the run of play, and on TV the court with the players on it.',
    ['overlay', 'scoreboard'],
    ['badminton', 'tennis', 'padel', 'pickleball', 'table-tennis', 'squash']
  ),
];

/** Baseline theme per surface, used when nothing (or something invalid) is chosen. */
export const defaultThemes = {
  overlay: 'broadcast-classic',
  scoreboard: 'filmable',
} as const satisfies Record<ThemeSurface, string>;

/** The looks that render on a surface, in display order. */
export const looksFor = (surface: ThemeSurface): ThemeManifest[] =>
  themeCatalog.filter((m) => m.supports.includes(surface));

/** A look id resolved for a surface: unknown ids, and looks that don't
 *  support the surface, fall back to the surface default. */
export const lookFor = (
  id: string | null | undefined,
  surface: ThemeSurface
): ThemeManifest => {
  const looks = looksFor(surface);
  return (
    looks.find((m) => m.id === id) ??
    (looks.find((m) => m.id === defaultThemes[surface]) as ThemeManifest)
  );
};
