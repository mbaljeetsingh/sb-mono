// One command for a store build, the np-mono way: a production bundle, the
// signed Android App Bundle and the iOS archive, collected in
// ~/Desktop/sb-builds-<date>/. `--upload` also sends the iOS build to App
// Store Connect (TestFlight). The .aab goes to Play Console by hand
// (Internal testing → Create release → upload).
//
//   pnpm release:native             build both
//   pnpm release:native --upload    build both, upload iOS
//   --skip-ios / --skip-android     one platform only
//
// Versions come from the native projects (README › Release): raise iOS
// CURRENT_PROJECT_VERSION and Android versionCode before every upload.

import { execFileSync } from 'node:child_process';
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const shell = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(shell, '../..');
const flags = new Set(process.argv.slice(2));
const isUpload = flags.has('--upload');
const hasIos = !flags.has('--skip-ios');
const hasAndroid = !flags.has('--skip-android');

/** The first capture of `pattern` in a file, or a clear error. */
function readFrom(path, pattern, what) {
  const match = pattern.exec(readFileSync(path, 'utf8'));
  if (!match?.[1]) throw new Error(`${what} not found in ${path}`);
  return match[1].trim();
}

const pbxproj = join(shell, 'ios/App/App.xcodeproj/project.pbxproj');
const gradle = join(shell, 'android/app/build.gradle');
const iosVersion = readFrom(
  pbxproj,
  /MARKETING_VERSION = ([^;]+);/,
  'MARKETING_VERSION'
);
const iosBuild = readFrom(
  pbxproj,
  /CURRENT_PROJECT_VERSION = ([^;]+);/,
  'CURRENT_PROJECT_VERSION'
);
const teamId = readFrom(
  pbxproj,
  /DEVELOPMENT_TEAM = ([^;]+);/,
  'DEVELOPMENT_TEAM'
);
const versionName = readFrom(gradle, /versionName "([^"]+)"/, 'versionName');
const versionCode = readFrom(gradle, /versionCode (\d+)/, 'versionCode');

// ~/Desktop/sb-builds-2026-12-11, then -2, -3… for more runs that day.
const day = new Date().toLocaleDateString('en-CA');
const base = join(homedir(), 'Desktop', `sb-builds-${day}`);
let out = base;
for (let n = 2; existsSync(out); n += 1) out = `${base}-${n}`;
mkdirSync(out, { recursive: true });

// A store build never points at local Supabase: drop the dev-loop switch.
const env = { ...process.env, LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' };
delete env.NATIVE_DEV;

function run(cmd, args, cwd, extraEnv = {}) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, {
    cwd,
    env: { ...env, ...extraEnv },
    stdio: 'inherit',
  });
}

/** xcodebuild prints thousands of lines: keep them in a log, show the tail on failure. */
function runLogged(cmd, args, cwd, logName) {
  const log = join(out, logName);
  console.log(`\n$ ${cmd} ${args.join(' ')}  (log: ${log})`);
  const fd = openSync(log, 'w');
  try {
    execFileSync(cmd, args, { cwd, env, stdio: ['ignore', fd, fd] });
  } catch (error) {
    const tail = readFileSync(log, 'utf8').split('\n').slice(-40).join('\n');
    console.error(`\n${tail}\n\n${cmd} failed, full log: ${log}`);
    throw error;
  } finally {
    closeSync(fd);
  }
}

run('pnpm', ['build:native'], repo);

const done = [];

if (hasAndroid) {
  const javaHome = execFileSync('/usr/libexec/java_home', ['-v', '21'], {
    encoding: 'utf8',
  }).trim();
  run('./gradlew', ['bundleRelease'], join(shell, 'android'), {
    JAVA_HOME: javaHome,
  });
  const aab = join(
    out,
    `scoreboard-android-v${versionName}-code${versionCode}.aab`
  );
  copyFileSync(
    join(shell, 'android/app/build/outputs/bundle/release/app-release.aab'),
    aab
  );
  done.push(
    `Android  ${aab}\n         → Play Console › Testing › Internal testing › Create new release`
  );
}

if (hasIos) {
  const archive = join(
    out,
    `scoreboard-ios-v${iosVersion}-b${iosBuild}.xcarchive`
  );
  runLogged(
    'xcodebuild',
    [
      '-project',
      'App.xcodeproj',
      '-scheme',
      'App',
      '-configuration',
      'Release',
      '-destination',
      'generic/platform=iOS',
      '-archivePath',
      archive,
      '-allowProvisioningUpdates',
      'archive',
    ],
    join(shell, 'ios/App'),
    'ios-archive.log'
  );
  const plist = join(out, 'export-upload.plist');
  writeFileSync(
    plist,
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>teamID</key><string>${teamId}</string>
<key>signingStyle</key><string>automatic</string>
<key>uploadSymbols</key><true/>
</dict></plist>
`
  );
  const exportArgs = [
    '-exportArchive',
    '-archivePath',
    archive,
    '-exportOptionsPlist',
    plist,
    '-exportPath',
    join(out, 'ios-export'),
    '-allowProvisioningUpdates',
  ];
  if (isUpload) {
    runLogged(
      'xcodebuild',
      exportArgs,
      join(shell, 'ios/App'),
      'ios-upload.log'
    );
    done.push(
      `iOS      build ${iosBuild} uploaded → App Store Connect › TestFlight (processing takes a few minutes)`
    );
  } else {
    done.push(
      `iOS      ${archive}\n         upload: xcodebuild ${exportArgs.map((a) => (a.includes(' ') ? `'${a}'` : a)).join(' ')}`
    );
  }
}

console.log(
  `\nScoreboard ${versionName} (iOS build ${iosBuild}, Android code ${versionCode}) in ${out}\n\n${done.join('\n')}\n`
);
