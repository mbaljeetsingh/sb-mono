// Preset ids are data: `matches.sport_preset` stores one per match and every
// replay of that match's log runs against whatever rules the id resolves to.
// So the registry is append-only — add ids, never repurpose one.
//
// __golden__/presets.json records every shipped id with a fingerprint of its
// rules. It is APPEND-ONLY:
//   - an id disappearing from the registry fails;
//   - an id whose rules (anything in its config but the displayName) changed
//     fails — ship the new rules under a new id instead;
//   - a new id passes, with a hint printing the line to add to the golden.
// Never edit or delete an existing line to make this pass.
//
// __golden__/replays.json pins one fixed log per preset (singles and doubles
// where both exist) to the state it ends in and a fingerprint of every state
// on the way. A failure there means a stored match would now replay to a
// different score or serve. If that change is intended (an engine fix the
// owner has signed off, knowing it rescores old matches), the failure prints
// the new values to record.

import { describe, expect, test } from 'vite-plus/test';
import presetsGolden from './__golden__/presets.json';
import replaysGolden from './__golden__/replays.json';
import {
  reduceRacquet,
  sportPresets,
  type RacquetConfig,
  type SportPresetId,
} from './index';
import {
  canonicalJson,
  checkGolden,
  configFingerprint,
  decodeLog,
  draftReplay,
  goldenEntry,
  replayProjection,
  traceFingerprint,
  type PresetGolden,
  type ReplayGolden,
} from './testing/golden';

const golden: PresetGolden = presetsGolden;

describe('preset golden (append-only)', () => {
  const result = checkGolden(golden, sportPresets);

  test('every recorded preset id is still in the registry', () => {
    expect(
      result.missing,
      'Stored matches carry these ids; removing one makes getPreset() ' +
        'silently replay them as badminton-21. Put the preset back.'
    ).toEqual([]);
  });

  test('every recorded preset id still means the same rules', () => {
    expect(
      result.changed,
      'These ids now resolve to different rules, which rescores every match ' +
        'played under them. Restore the config and add the new rules under a ' +
        'new id.'
    ).toEqual([]);
  });

  test('new preset ids only need recording', () => {
    if (result.added.length > 0) {
      const lines = result.added
        .map(
          ({ id, entry }) =>
            '  ' + JSON.stringify(id) + ': ' + JSON.stringify(entry)
        )
        .join(',\n');
      console.warn(
        'New preset ids are not in src/__golden__/presets.json yet. Append:\n' +
          lines
      );
    }
  });
});

describe('checkGolden', () => {
  const cfg = sportPresets['badminton-21'].config;
  const base = { 'badminton-21': { config: cfg } };
  const recorded: PresetGolden = { 'badminton-21': goldenEntry(cfg) };

  test('passes an unchanged registry', () => {
    expect(checkGolden(recorded, base)).toEqual({
      missing: [],
      changed: [],
      added: [],
    });
  });

  test('fails a removed id, even though getPreset would fall back', () => {
    expect(checkGolden(recorded, {}).missing).toEqual(['badminton-21']);
  });

  test('fails a repurposed id', () => {
    const moved = { 'badminton-21': { config: { ...cfg, cap: null } } };
    const { changed } = checkGolden(recorded, moved);
    expect(changed.map((c) => c.id)).toEqual(['badminton-21']);
    const sport = checkGolden(recorded, {
      'badminton-21': { config: { ...cfg, sport: 'squash' } },
    });
    expect(sport.changed).toHaveLength(1);
  });

  test('lets a new id through with the entry to record', () => {
    const more = {
      ...base,
      'badminton-11': { config: { ...cfg, pointsPerGame: 11 } },
    };
    const r = checkGolden(recorded, more);
    expect(r.missing).toEqual([]);
    expect(r.changed).toEqual([]);
    expect(r.added).toEqual([
      { id: 'badminton-11', entry: goldenEntry(more['badminton-11'].config) },
    ]);
  });

  test('ignores the label and key order, not the rules', () => {
    const relabelled = { ...cfg, displayName: 'Badminton (renamed)' };
    expect(configFingerprint(relabelled)).toBe(configFingerprint(cfg));
    const reordered = Object.fromEntries(
      Object.entries(cfg).reverse()
    ) as RacquetConfig;
    expect(configFingerprint(reordered)).toBe(configFingerprint(cfg));
    expect(configFingerprint({ ...cfg, winBy: 1 })).not.toBe(
      configFingerprint(cfg)
    );
    expect(
      configFingerprint({ ...cfg, gameTier: { pointsToWin: 4, winBy: 2 } })
    ).not.toBe(
      configFingerprint({ ...cfg, gameTier: { pointsToWin: 4, winBy: 1 } })
    );
  });

  test('canonical JSON sorts keys at every depth', () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [{ f: 1, e: 2 }] } })).toBe(
      '{"a":{"c":[{"e":2,"f":1}],"d":2},"b":1}'
    );
  });
});

const replays = replaysGolden as Record<string, ReplayGolden>;

describe('golden replays', () => {
  test('cover every recorded preset', () => {
    const covered = new Set(Object.values(replays).map((r) => r.preset));
    expect(Object.keys(golden).filter((id) => !covered.has(id))).toEqual([]);
    // A preset added since has no replay yet: draft one to record.
    const drafts = Object.entries(sportPresets)
      .filter(([id]) => !covered.has(id))
      .map(([id, p]) => {
        const r = draftReplay(
          id,
          p.config,
          !p.config.singlesOnly,
          reduceRacquet
        );
        return '  ' + JSON.stringify(id) + ': ' + JSON.stringify(r);
      });
    if (drafts.length > 0) {
      console.warn(
        'New presets have no golden replay in src/__golden__/replays.json. Append:\n' +
          drafts.join(',\n')
      );
    }
  });

  test('the log code reads as the operator played', () => {
    // A love game, then a love set, under tennis scoring.
    const cfg = sportPresets['tennis-official'].config;
    const game = reduceRacquet(decodeLog('AAAA', 'A', false), cfg);
    expect(game.games).toEqual([{ a: 1, b: 0 }]);
    const set = reduceRacquet(decodeLog('A'.repeat(24), 'A', false), cfg);
    expect(set.gamesWon).toEqual({ a: 1, b: 0 });
    // Undo trims the last rally; a red card is a point to the other side.
    const bwf = sportPresets['badminton-21'].config;
    expect(reduceRacquet(decodeLog('AABuR', 'A', false), bwf).games).toEqual([
      { a: 3, b: 0 },
    ]);
  });

  test.each(Object.entries(replays))('%s', (_name, r) => {
    const cfg = sportPresets[r.preset as SportPresetId].config;
    const log = decodeLog(r.log, r.server, r.doubles);
    const final = reduceRacquet(log, cfg);
    const now = {
      final: replayProjection(final),
      trace: traceFingerprint(log, (events) => reduceRacquet(events, cfg)),
    };
    expect(now, 'The replay no longer ends where it did.').toEqual({
      final: r.final,
      trace: r.trace,
    });
  });
});
