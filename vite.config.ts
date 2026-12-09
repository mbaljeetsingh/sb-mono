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

// Tests import from vite-plus/test, which pins Vitest to the version Vite+
// ships. An override replaces no-restricted-imports' options for its files,
// so every override that sets the rule spreads this in.
const VITEST = {
  group: ['vitest', 'vitest/*'],
  message: "Import test APIs from 'vite-plus/test'.",
};

export default defineConfig({
  lint: {
    plugins: ['typescript', 'unicorn', 'oxc', 'react', 'jsx-a11y', 'import'],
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
          // Device storage comes in through KeyValueStore / StringKV, and the
          // event log lives in IndexedDB: a point in localStorage is a point a
          // full quota or a cleared site silently loses.
          'no-restricted-globals': [
            'error',
            {
              globals: [
                {
                  name: 'localStorage',
                  message:
                    'Shared packages take storage through an adapter; the event log stays in IndexedDB.',
                },
                {
                  name: 'sessionStorage',
                  message:
                    'Shared packages take storage through an adapter; the event log stays in IndexedDB.',
                },
              ],
              checkGlobalObject: true,
            },
          ],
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
                VITEST,
              ],
            },
          ],
        },
      },
      {
        // Only data/ talks to Supabase: screens and hooks go through its
        // typed queries and mutations or @sb/sync, never the client itself.
        // The auth store owns the session, so it holds the client too.
        files: ['apps/web/src/**'],
        excludeFiles: ['apps/web/src/data/**', 'apps/web/src/stores/auth.ts'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  group: ['@/data/supabase', '**/data/supabase'],
                  message:
                    'Go through data/ (typed queries and mutations) or @sb/sync, not the Supabase client.',
                },
                {
                  group: ['@supabase/supabase-js'],
                  allowTypeImports: true,
                  message:
                    'Only data/supabase.ts creates a Supabase client; import its types only.',
                },
                VITEST,
              ],
            },
          ],
        },
      },
      {
        // Default exports where a framework asks for them: Expo Router's
        // screens and layouts, tool configs, and Void's defineEnv.
        files: [
          'apps/mobile/src/app/**',
          '**/*.config.{ts,mts,js,mjs,cjs}',
          'apps/web/env.ts',
        ],
        rules: { 'import/no-default-export': 'off' },
      },
    ],
    rules: {
      // Files are kebab-case (`team-row.tsx`). Leading `_`, `$` and `-` in
      // router files (`__root.tsx`, `$.tsx`, `-access.ts`, `_layout.tsx`)
      // are allowed by the rule itself.
      'unicorn/filename-case': ['error', { case: 'kebabCase' }],
      // Named exports only, so a rename is one find-and-replace and imports
      // read the same everywhere (route files export `Route`).
      'import/no-default-export': 'error',
      'no-restricted-imports': ['error', { patterns: [VITEST] }],
      // No `any`: an unknown value is `unknown` and gets narrowed.
      'typescript/no-explicit-any': 'error',
      // `import type` for types, so a type-only import never pulls a module
      // (and its side effects) into the bundle.
      'typescript/consistent-type-imports': 'error',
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
