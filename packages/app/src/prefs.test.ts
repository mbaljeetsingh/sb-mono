import { describe, expect, it } from 'vite-plus/test';
import { clearDeviceData, forgetMatchPrefs } from './device-data';
import { prefKeys } from './pref-keys';
import { isBoolean, parsePref, readPref, writePref } from './prefs';
import { createMemoryPrefs } from './testing';

describe('prefs', () => {
  it('reads JSON, and the fallback for absent, unreadable or mistyped values', () => {
    expect(parsePref('true', false, isBoolean)).toBe(true);
    expect(parsePref(undefined, false, isBoolean)).toBe(false);
    expect(parsePref('{nope', false, isBoolean)).toBe(false);
    expect(parsePref('"yes"', false, isBoolean)).toBe(false);
    expect(parsePref('null', 'x')).toBeNull();
  });

  it('writes JSON and removes on undefined', () => {
    const prefs = createMemoryPrefs();
    writePref(prefs, 'sb:a', { n: 1 });
    expect(prefs.data.get('sb:a')).toBe('{"n":1}');
    expect(readPref(prefs, 'sb:a', null)).toEqual({ n: 1 });
    writePref(prefs, 'sb:a', undefined);
    expect(prefs.data.has('sb:a')).toBe(false);
  });

  it('survives a store that throws', () => {
    const prefs = createMemoryPrefs();
    prefs.getString = () => {
      throw new Error('blocked');
    };
    prefs.set = () => {
      throw new Error('blocked');
    };
    expect(readPref(prefs, 'sb:a', 1)).toBe(1);
    expect(() => writePref(prefs, 'sb:a', 2)).not.toThrow();
  });
});

describe('device data', () => {
  const seeded = () => {
    const prefs = createMemoryPrefs();
    for (const key of [
      prefKeys.deviceId,
      prefKeys.theme,
      prefKeys.courtColor,
      prefKeys.recentPlayers,
      prefKeys.lastFormat,
      prefKeys.sidesSwapped('m1'),
      prefKeys.renderAnchors('m1'),
      prefKeys.rallyShots('m1'),
      prefKeys.sidesSwapped('m2'),
    ])
      prefs.set(key, '1');
    return prefs;
  };
  const store = {
    get: async () => undefined,
    set: async () => undefined,
    del: async () => undefined,
    keys: async () => [],
  };

  it("forgets one match's screen state", () => {
    const prefs = seeded();
    forgetMatchPrefs(prefs, 'm1');
    expect(prefs.data.has(prefKeys.sidesSwapped('m1'))).toBe(false);
    expect(prefs.data.has(prefKeys.renderAnchors('m1'))).toBe(false);
    expect(prefs.data.has(prefKeys.rallyShots('m1'))).toBe(false);
    expect(prefs.data.has(prefKeys.sidesSwapped('m2'))).toBe(true);
  });

  it("clears the operator's data and keeps the device's settings", async () => {
    const prefs = seeded();
    await clearDeviceData(prefs, store, ['m1']);
    expect([...prefs.data.keys()].sort()).toEqual(
      [prefKeys.courtColor, prefKeys.deviceId, prefKeys.theme].sort()
    );
  });
});
