#!/usr/bin/env node
// Fails when code reads the environment outside the one module that owns it.
// apps/web/src/lib/env.ts is the only reader of import.meta.env (it validates
// the VITE_* values with Zod, so a misconfigured build fails at boot with the
// variable named); apps/mobile/src/env.ts is the only reader of process.env
// (Expo inlines EXPO_PUBLIC_* only for a literal `process.env.EXPO_PUBLIC_X`).
// The shared packages read neither: config comes in as arguments. A file that
// genuinely needs its own read goes in ALLOWED, with the reason.
//
// Oxlint has no rule for a meta-property (`import.meta.env`), so this parses
// each file with TypeScript and looks at the code, not the comments.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const ALLOWED = new Map([
  ['apps/web/src/lib/env.ts', 'the app’s config, validated with Zod'],
  ['apps/mobile/src/env.ts', 'the app’s config, inlined by Expo'],
  // Dev tooling only: Vite's own DEV flag, not app config.
  ['apps/web/src/routes/dev.themes.tsx', 'gates a dev-only page on Vite’s DEV'],
  ['apps/web/src/routes/dev.court.tsx', 'gates a dev-only page on Vite’s DEV'],
]);

const ROOTS = [
  'apps/web/src',
  'apps/mobile/src',
  ...readdirSync('packages').map((name) => join('packages', name, 'src')),
].filter((dir) => existsSync(dir));

// Tests and test helpers aren't app config: a test may read process.env (a
// CI flag, a fast-check seed) without going through the app's env module.
const isSource = (path) =>
  /\.(m|c)?[jt]sx?$/.test(path) &&
  !path.endsWith('.d.ts') &&
  !/\.test\.[jt]sx?$/.test(path);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'testing') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (isSource(path)) out.push(path);
  }
  return out;
}

/** `import.meta.env` or `process.env`, as a property access. */
function envRead(node) {
  if (!ts.isPropertyAccessExpression(node) || node.name.text !== 'env')
    return undefined;
  const target = node.expression;
  if (
    ts.isMetaProperty(target) &&
    target.keywordToken === ts.SyntaxKind.ImportKeyword
  )
    return 'import.meta.env';
  if (ts.isIdentifier(target) && target.text === 'process')
    return 'process.env';
  return undefined;
}

const found = [];
const readers = new Set();
for (const path of ROOTS.flatMap((dir) => walk(dir))) {
  const text = readFileSync(path, 'utf8');
  if (!/import\.meta|process/.test(text)) continue;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const visit = (node) => {
    const read = envRead(node);
    if (read) {
      readers.add(path);
      if (!ALLOWED.has(path)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        found.push(`${relative('.', path)}:${line + 1}  ${read}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

const stale = [...ALLOWED.keys()].filter((path) => !readers.has(path));
if (stale.length > 0) {
  console.error(
    'Allowed env readers that no longer read the environment (drop them from ALLOWED):'
  );
  for (const path of stale) console.error('  ' + path);
  process.exit(1);
}
if (found.length > 0) {
  console.error(
    'Environment reads outside the env modules (use env from @/lib/env or @/env, or allow the file with a reason in scripts/check-env-reads.mjs):'
  );
  for (const line of found) console.error('  ' + line);
  process.exit(1);
}
console.log('Only the env modules read import.meta.env and process.env.');
