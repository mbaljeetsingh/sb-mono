import { describe, expect, it } from 'vite-plus/test';
import { themeScript } from './theme-script';

type Run = { stored?: string; path?: string; prefersDark?: boolean };

/** Runs the inline script against a fake page; returns <html>'s classes. */
function run({ stored, path = '/', prefersDark = false }: Run) {
  const classes = new Set<string>();
  const style = { colorScheme: '' };
  const page = {
    localStorage: { getItem: () => stored ?? null },
    location: { pathname: path },
    matchMedia: () => ({ matches: prefersDark }),
    document: {
      documentElement: {
        classList: { add: (c: string) => classes.add(c) },
        style,
      },
    },
  };
  // oxlint-disable-next-line typescript/no-implied-eval -- the script ships as text
  new Function(
    'localStorage',
    'location',
    'matchMedia',
    'document',
    themeScript
  )(page.localStorage, page.location, page.matchMedia, page.document);
  return { classes: [...classes].sort(), colorScheme: style.colorScheme };
}

describe('themeScript', () => {
  it('follows the stored choice', () => {
    expect(run({ stored: '"dark"' })).toEqual({
      classes: ['dark'],
      colorScheme: 'dark',
    });
    expect(run({ stored: '"light"', prefersDark: true }).classes).toEqual([
      'light',
    ]);
  });

  it('follows the OS for "system", no choice or a broken value', () => {
    expect(run({ stored: '"system"', prefersDark: true }).classes).toEqual([
      'dark',
    ]);
    expect(run({}).classes).toEqual(['light']);
    expect(run({ stored: '{oops', prefersDark: true }).classes).toEqual([
      'dark',
    ]);
  });

  it('paints overlays light and transparent whatever the choice', () => {
    expect(run({ stored: '"dark"', path: '/m/abc/overlay' }).classes).toEqual([
      'light',
      'transparent-page',
    ]);
    expect(run({ path: '/d/abc/overlay/' }).classes).toEqual([
      'light',
      'transparent-page',
    ]);
  });
});
