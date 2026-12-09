// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vite-plus/test';
import { isBoolean } from './prefs';
import { createMemoryPrefs } from './testing';
import { useStoredPref } from './use-pref';

describe('useStoredPref', () => {
  it('reads the fallback, then what any reader writes', () => {
    const prefs = createMemoryPrefs();
    const a = renderHook(() => useStoredPref(prefs, 'sb:x', false, isBoolean));
    const b = renderHook(() => useStoredPref(prefs, 'sb:x', false, isBoolean));
    expect(a.result.current[0]).toBe(false);
    act(() => a.result.current[1](true));
    expect(b.result.current[0]).toBe(true);
    expect(prefs.data.get('sb:x')).toBe('true');
  });

  it('applies quick functional updates to the latest value', () => {
    const prefs = createMemoryPrefs();
    const { result } = renderHook(() =>
      useStoredPref(prefs, 'sb:x', false, isBoolean)
    );
    // Two taps inside one render: neither may act on a stale value.
    act(() => {
      result.current[1]((v) => !v);
      result.current[1]((v) => !v);
    });
    expect(result.current[0]).toBe(false);
  });

  it('keeps one reference until the stored text changes', () => {
    const prefs = createMemoryPrefs();
    prefs.set('sb:list', '["a"]');
    const { result, rerender } = renderHook(() =>
      useStoredPref<string[]>(prefs, 'sb:list', [])
    );
    const first = result.current[0];
    rerender();
    expect(result.current[0]).toBe(first);
  });

  it('falls back on a mistyped value, and follows a key change', () => {
    const prefs = createMemoryPrefs();
    prefs.set('sb:a', '"yes"');
    prefs.set('sb:b', 'true');
    const { result, rerender } = renderHook(
      ({ key }) => useStoredPref(prefs, key, false, isBoolean),
      { initialProps: { key: 'sb:a' } }
    );
    expect(result.current[0]).toBe(false);
    rerender({ key: 'sb:b' });
    expect(result.current[0]).toBe(true);
    act(() => result.current[2]());
    expect(prefs.data.has('sb:b')).toBe(false);
  });
});
