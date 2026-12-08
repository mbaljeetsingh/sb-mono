import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { createRegistry } from './registry';

const make = () => {
  const created: {
    key: string;
    start: ReturnType<typeof vi.fn>;
    dispose: ReturnType<typeof vi.fn>;
  }[] = [];
  const registry = createRegistry(
    (key) => {
      const instance = { key, start: vi.fn(), dispose: vi.fn() };
      created.push(instance);
      return instance;
    },
    { lingerMs: 100 }
  );
  return { registry, created };
};

afterEach(() => vi.useRealTimers());

describe('registry', () => {
  it('shares one instance per key and starts it once', () => {
    const { registry, created } = make();
    const a = registry.acquire('m1');
    const b = registry.acquire('m1');
    expect(a.instance).toBe(b.instance);
    expect(registry.get('m1')).toBe(a.instance);
    expect(created).toHaveLength(1);
    expect(registry.acquire('m2').instance).not.toBe(a.instance);
  });

  it('disposes after the last release plus the linger, not before', () => {
    vi.useFakeTimers();
    const { registry, created } = make();
    const a = registry.acquire('m1');
    const b = registry.acquire('m1');
    a.release();
    a.release(); // idempotent
    vi.advanceTimersByTime(1_000);
    expect(created[0]?.dispose).not.toHaveBeenCalled();
    b.release();
    vi.advanceTimersByTime(99);
    expect(created[0]?.dispose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(created[0]?.dispose).toHaveBeenCalledOnce();
    expect(registry.size()).toBe(0);
    // A later consumer gets a fresh instance.
    expect(registry.acquire('m1').instance).not.toBe(created[0]);
  });

  it('keeps the instance when re-acquired within the linger (StrictMode, route change)', () => {
    vi.useFakeTimers();
    const { registry, created } = make();
    registry.acquire('m1').release();
    const again = registry.acquire('m1');
    vi.advanceTimersByTime(1_000);
    expect(again.instance).toBe(created[0]);
    expect(created[0]?.dispose).not.toHaveBeenCalled();
  });

  it('get() alone never starts anything', () => {
    const { registry, created } = make();
    registry.get('m1');
    expect(created[0]?.start).not.toHaveBeenCalled();
    registry.clear();
    expect(created[0]?.dispose).toHaveBeenCalledOnce();
  });
});
