import { describe, expect, it } from 'vite-plus/test';
import { lookFor, looksFor, themeCatalog } from './catalog';
import { getTheme, themes, themesFor } from './registry';

describe('theme catalog', () => {
  it('has a component for every look, in the same order', () => {
    expect(Object.keys(themes)).toEqual(themeCatalog.map((m) => m.id));
    for (const m of themeCatalog) expect(themes[m.id]?.component).toBeTruthy();
  });

  it('lists and resolves looks like the registry', () => {
    expect(looksFor('overlay').map((m) => m.id)).toEqual(
      themesFor('overlay').map((t) => t.manifest.id)
    );
    for (const id of ['chair', 'filmable', 'nope', null]) {
      expect(lookFor(id, 'overlay').id).toBe(
        getTheme(id, 'overlay').manifest.id
      );
    }
  });
});
