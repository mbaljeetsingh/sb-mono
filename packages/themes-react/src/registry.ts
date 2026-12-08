// Registry of the built-in themes: the catalog's manifests (catalog.ts, in
// display order) paired with their components.

import { defaultThemes, themeCatalog } from './catalog';
import { BroadcastClassic } from './themes/broadcast-classic';
import { ChairOverlay } from './themes/chair/chair-overlay';
import { MinimalBug } from './themes/minimal-bug';
import { ScoreBug } from './themes/score-bug';
import { TopRibbon } from './themes/top-ribbon';
import { TourCard } from './themes/tour-card';
import { VerticalStack } from './themes/vertical-stack';
import type { ThemeEntry, ThemeSurface } from './types';

const components: Record<string, Pick<ThemeEntry, 'component' | 'surfaces'>> = {
  'tour-card': { component: TourCard },
  'score-bug': { component: ScoreBug },
  'broadcast-classic': { component: BroadcastClassic },
  'minimal-bug': { component: MinimalBug },
  'top-ribbon': { component: TopRibbon },
  'vertical-stack': { component: VerticalStack },
  chair: { component: ChairOverlay },
};

export const themes: Record<string, ThemeEntry> = Object.fromEntries(
  themeCatalog.map((manifest) => [
    manifest.id,
    { ...components[manifest.id]!, manifest },
  ])
);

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
};

export { defaultThemes };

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
