import { defineConfig } from 'vite-plus';

// Repo-wide lint, format and pre-commit rules. Each app's own build and test
// config stays in its package (apps/web/vite.config.ts).

// Generated code: the shadcn CLI, the TanStack Router plugin, React Native
// Reusables, the token script and `pnpm supabase:types` own these files.
const GENERATED = [
  'apps/web/src/components/ui/**',
  'apps/web/src/routeTree.gen.ts',
  'apps/mobile/src/components/ui/**',
  'apps/mobile/src/theme/**',
  'packages/shared/src/types/supabase.ts',
];

// Native projects and tool output.
const NATIVE = [
  'apps/mobile/ios/**',
  'apps/mobile/android/**',
  'apps/mobile/.expo/**',
  '.claude/**',
  'supabase/.temp/**',
];

export default defineConfig({
  lint: {
    plugins: ['typescript', 'unicorn', 'oxc', 'react', 'jsx-a11y'],
    ignorePatterns: [...GENERATED, ...NATIVE],
    // Rules that read TypeScript's types (oxlint-tsgolint). Type errors
    // themselves stay with each package's `tsc --noEmit`.
    options: { typeAware: true },
    overrides: [
      {
        // The shared packages run on the web and in the Expo app: platform
        // APIs come in through adapters (AppPlatform, KeyValueStore,
        // Connectivity), never by import.
        files: ['packages/{engine,sync,court,app,shared}/src/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  group: [
                    'react-dom',
                    'react-dom/*',
                    'react-native',
                    'react-native-*',
                    'expo',
                    'expo-*',
                    '@expo/*',
                    '@/*',
                  ],
                  message:
                    'Shared packages stay platform-free: take it through an adapter.',
                },
              ],
            },
          ],
        },
      },
    ],
    rules: {
      // An async call nobody awaits or catches loses its error: in a
      // local-first app that's a point that silently never syncs.
      'typescript/no-floating-promises': 'error',
      // Our objects are closures (`{ undo() {…} }`, `{ getSnapshot }`), never
      // `this`-bound classes, so passing a method on is always safe.
      'typescript/unbound-method': 'off',
      // Icons and court drawings are <svg role="img">, which is the right markup.
      'jsx-a11y/prefer-tag-over-role': 'off',
      // Focus goes to the name field the scorer just opened.
      'jsx-a11y/no-autofocus': 'off',
      // The only media are the scorer's own recordings, which have no captions.
      'jsx-a11y/media-has-caption': 'off',
    },
  },
  fmt: {
    singleQuote: true,
    semi: true,
    trailingComma: 'es5',
    arrowParens: 'always',
    printWidth: 80,
    tabWidth: 2,
    useTabs: false,
    // Key order in package.json is the author's.
    sortPackageJson: false,
    // Code only, as before: docs, SQL, HTML and email templates are written by hand.
    ignorePatterns: [
      ...GENERATED,
      ...NATIVE,
      '**/*.md',
      '**/*.{yml,yaml,toml}',
      '**/*.html',
      'supabase/**',
      'docs/**',
    ],
  },
  // Cache package scripts run through `vp run` (typecheck, test, build): a
  // package whose inputs haven't changed replays its last result.
  run: { cache: { scripts: true } },
  staged: {
    '*.{ts,tsx,js,mjs,css,json}': 'vp fmt --no-error-on-unmatched-pattern',
  },
});
