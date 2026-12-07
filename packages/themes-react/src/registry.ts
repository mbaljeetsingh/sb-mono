// Registry of the built-in themes. Insertion order is display order: pickers
// list themes the way they appear here.

import { ArenaBoard } from './themes/arena-board';
import { BroadcastClassic } from './themes/broadcast-classic';
import { ChairOverlay } from './themes/chair/chair-overlay';
import { ChairTv } from './themes/chair/chair-tv';
import { Filmable } from './themes/filmable';
import { MinimalBug } from './themes/minimal-bug';
import { MinimalTypographic } from './themes/minimal-typographic';
import { ScoreBug } from './themes/score-bug';
import { Scorecard } from './themes/scorecard';
import { TopRibbon } from './themes/top-ribbon';
import { TourCard } from './themes/tour-card';
import { VerticalBoard } from './themes/vertical-board';
import { VerticalStack } from './themes/vertical-stack';
import type { ThemeEntry, ThemeSurface } from './types';

const builtIn = (
  id: string,
  name: string,
  description: string,
  surface: ThemeSurface,
  component: ThemeEntry['component']
): ThemeEntry => ({
  component,
  manifest: {
    id,
    name,
    description,
    author: 'Scoreboard core team',
    license: 'MIT',
    version: '1.0.0',
    supports: [surface],
    supportedSports: ['badminton', 'tennis', 'pickleball', 'table-tennis'],
    bundleSizeBytes: 0,
  },
});

export const themes: Record<string, ThemeEntry> = {
  'tour-card': builtIn(
    'tour-card',
    'Tour Card',
    'World-tour lower third — boxed per-game cells, code plates, flat broadcast ink.',
    'overlay',
    TourCard
  ),
  'score-bug': builtIn(
    'score-bug',
    'Score Bug',
    'Compact stacked corner bug (300px) with team codes and game cells — the TV-feed footprint.',
    'overlay',
    ScoreBug
  ),
  'arena-board': builtIn(
    'arena-board',
    'Arena Board',
    'Official scoring-table board — row per team, labelled columns, framed digit windows.',
    'scoreboard',
    ArenaBoard
  ),
  'vertical-board': builtIn(
    'vertical-board',
    'Vertical Board',
    'Full-bleed team panels for a tablet propped courtside. Portrait-first, works landscape.',
    'scoreboard',
    VerticalBoard
  ),
  'broadcast-classic': builtIn(
    'broadcast-classic',
    'Broadcast Classic',
    'ESPN-style lower-third for OBS overlay.',
    'overlay',
    BroadcastClassic
  ),
  'minimal-bug': builtIn(
    'minimal-bug',
    'Minimal Bug',
    'Tiny corner overlay for understated streams.',
    'overlay',
    MinimalBug
  ),
  'top-ribbon': builtIn(
    'top-ribbon',
    'Top Ribbon',
    'Center-stage scoreboard banner pinned to the top.',
    'overlay',
    TopRibbon
  ),
  filmable: builtIn(
    'filmable',
    'Filmable',
    'High-contrast scoreboard for tablets/TVs filmed by a camera.',
    'scoreboard',
    Filmable
  ),
  'minimal-typographic': builtIn(
    'minimal-typographic',
    'Minimal Typographic',
    'Light, editorial, big-number scoreboard.',
    'scoreboard',
    MinimalTypographic
  ),
  'vertical-stack': builtIn(
    'vertical-stack',
    'Vertical Stack',
    'Bottom-center stacked overlay sized for portrait streams (TikTok / Reels / IG Live).',
    'overlay',
    VerticalStack
  ),
  scorecard: builtIn(
    'scorecard',
    'Scorecard',
    'Tournament-program-style scoreboard with a column per game and per-team rows.',
    'scoreboard',
    Scorecard
  ),
  chair: {
    component: ChairOverlay,
    surfaces: { overlay: ChairOverlay, scoreboard: ChairTv },
    manifest: {
      id: 'chair',
      name: 'Chair',
      description:
        'The view from the umpire’s chair: ring-bound flip cards, the run of play, and on TV the court with the players on it.',
      author: 'Scoreboard core team',
      license: 'MIT',
      version: '1.0.0',
      bundleSizeBytes: 0,
      supports: ['overlay', 'scoreboard'],
      supportedSports: [
        'badminton',
        'tennis',
        'padel',
        'pickleball',
        'table-tennis',
        'squash',
      ],
    },
  },
};

/** Per-surface entries for themes that ship a component per surface, made
 *  once so a resolved entry keeps its identity between renders. */
const bySurface = (surface: ThemeSurface): Record<string, ThemeEntry> =>
  Object.fromEntries(
    Object.entries(themes).map(([id, entry]) => {
      const component = entry.surfaces?.[surface];
      return [id, component ? { ...entry, component } : entry];
    })
  );

const resolved: Record<ThemeSurface, Record<string, ThemeEntry>> = {
  overlay: bySurface('overlay'),
  scoreboard: bySurface('scoreboard'),
};

/** Baseline theme per surface, used when nothing (or something invalid) is chosen. */
export const defaultThemes = {
  overlay: 'broadcast-classic',
  scoreboard: 'filmable',
} as const satisfies Record<ThemeSurface, string>;

/**
 * Resolve a theme id for a surface. Unknown ids, and themes that don't support
 * the surface, fall back to the surface default.
 */
export const getTheme = (
  id: string | null | undefined,
  surface: ThemeSurface
): ThemeEntry => {
  const entry = id ? resolved[surface][id] : undefined;
  if (entry?.manifest.supports.includes(surface)) return entry;
  return resolved[surface][defaultThemes[surface]]!;
};

/** The themes that render on a surface, in registry order. */
export const themesFor = (surface: ThemeSurface): ThemeEntry[] =>
  Object.values(resolved[surface]).filter((t) =>
    t.manifest.supports.includes(surface)
  );
