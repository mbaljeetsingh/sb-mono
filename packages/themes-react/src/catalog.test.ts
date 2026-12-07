import { describe, expect, it } from 'vitest';
import { lookFor, looksFor, themeCatalog } from './catalog';
import { getTheme, themes, themesFor } from './registry';

describe('theme catalog', () => {
  it('has a component for every look, in the same order', () => {
    expect(Object.keys(themes)).toEqual(themeCatalog.map((m) => m.id));
    for (const m of themeCatalog) expect(themes[m.id]?.component).toBeTruthy();
  });

  it('lists and resolves looks like the registry', () => {
    for (const surface of ['overlay', 'scoreboard'] as const) {
      expect(looksFor(surface).map((m) => m.id)).toEqual(
        themesFor(surface).map((t) => t.manifest.id)
      );
      for (const id of ['chair', 'filmable', 'nope', null]) {
        expect(lookFor(id, surface).id).toBe(getTheme(id, surface).manifest.id);
      }
    }
  });
});
