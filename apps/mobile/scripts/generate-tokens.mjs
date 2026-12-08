/**
 * Regenerate src/theme/tokens-native.css and src/theme/colors.ts from the web
 * app's tokens (apps/web/src/styles/theme.css), so the two apps cannot drift.
 *
 * Why not import theme.css directly: NativeWind has no <html> to hang `.dark`
 * on, so the dark values have to sit under `prefers-color-scheme` (the form
 * react-native-css reads, following React Native's Appearance); and the web
 * file also carries fonts, keyframes, calc() radii and base-layer rules that
 * mean nothing to a native view. colors.ts exists because style props such as
 * an icon tint or a navigation theme take values, not class names.
 *
 * Run: pnpm --filter @sb/mobile tokens
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, '../web/src/styles/theme.css');
const src = readFileSync(source, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The declarations of the first block whose selector line starts with `selector`. */
function block(selector, from = 0) {
  const start = src.indexOf(selector, from);
  if (start < 0) throw new Error(`theme.css: no ${selector} block`);
  const open = src.indexOf('{', start);
  return { body: src.slice(open + 1, src.indexOf('\n}', open)), end: open };
}

const decls = (body) =>
  [...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [
    name,
    value.trim().replace(/\s+/g, ' '),
  ]);

const themeInline = block('@theme inline');
const lightRoot = block(':root', themeInline.end);
// The Floor mats sit in a second :root block, the same in both modes.
const mats = decls(block(':root', lightRoot.end + 1).body);
const light = [...decls(lightRoot.body), ...mats];
// Dark overrides only what it names; everything else keeps its light value.
const darkOverrides = new Map(decls(block('.dark,').body));
const dark = [
  ...light.map(([name, value]) => [name, darkOverrides.get(name) ?? value]),
  ...[...darkOverrides].filter(([name]) => !light.some(([n]) => n === name)),
];

// Literal colours only: a native style prop cannot resolve var() or calc().
const isColor = (v) =>
  /^#[0-9a-f]{3,8}$/i.test(v) || /^rgba?\(/i.test(v) || v === 'transparent';

// Utility tokens: every colour alias, plus the score sizes. Radii are computed
// from --radius rather than copied, because their calc() is web-only.
const themeDecls = decls(themeInline.body).filter(
  ([name]) => name.startsWith('color-') || name.startsWith('text-score-')
);
const radiusRem = Number.parseFloat(
  light.find(([n]) => n === 'radius')?.[1] ?? '0.75'
);
const radius = radiusRem * 16;
const radii = {
  sm: radius - 4,
  md: radius - 2,
  lg: radius,
  xl: radius + 4,
  '2xl': radius + 8,
};

const line = ([name, value]) => `  --${name}: ${value};`;
const lightColors = light.filter(([, v]) => isColor(v));
const darkColors = dark.filter(([, v]) => isColor(v));

writeFileSync(
  join(root, 'src/theme/tokens-native.css'),
  `/*
 * Scoreboard's palette for the Expo app. GENERATED from
 * apps/web/src/styles/theme.css by scripts/generate-tokens.mjs; edit that file
 * and run \`pnpm --filter @sb/mobile tokens\`.
 *
 * Dark values sit under prefers-color-scheme (react-native-css follows
 * Appearance, which src/lib/theme.ts sets; dark is the default).
 */

@theme inline {
${themeDecls.map(line).join('\n')}

${Object.entries(radii)
  .map(([k, v]) => `  --radius-${k}: ${v}px;`)
  .join('\n')}
}

:root {
${lightColors.map(line).join('\n')}
}

@media (prefers-color-scheme: dark) {
  :root {
${darkColors.map((d) => `  ${line(d)}`).join('\n')}
  }
}
`
);

const camel = (name) => name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const entries = (list) =>
  list.map(([k, v]) => `    ${camel(k)}: '${v}',`).join('\n');

writeFileSync(
  join(root, 'src/theme/colors.ts'),
  `/**
 * The palette as values, for props that take a colour rather than a class
 * (icon tints, the navigation theme, the status bar). GENERATED from
 * apps/web/src/styles/theme.css by scripts/generate-tokens.mjs.
 *
 * Read it through \`useColors()\` (src/lib/theme.ts), never by picking a
 * scheme at import: the palette switches at runtime.
 */
export const palettes = {
  light: {
${entries(lightColors)}
  },
  dark: {
${entries(darkColors)}
  },
} as const;

export type Palette = (typeof palettes)['light' | 'dark'];
`
);

console.log(
  `tokens-native.css and colors.ts regenerated (${lightColors.length} light, ${darkColors.length} dark)`
);
