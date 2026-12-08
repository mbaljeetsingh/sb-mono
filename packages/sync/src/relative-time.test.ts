import { describe, expect, it } from 'vite-plus/test';
import { formatRelativeTime } from './relative-time';

const now = new Date('2026-12-07T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

describe('formatRelativeTime', () => {
  it('reads under a minute, and a clock skewed into the future, as just now', () => {
    expect(formatRelativeTime(ago(30_000), now)).toBe('just now');
    expect(formatRelativeTime(ago(-90_000), now)).toBe('just now');
  });

  it('steps through minutes, hours and days', () => {
    expect(formatRelativeTime(ago(5 * 60_000), now)).toBe('5m ago');
    expect(formatRelativeTime(ago(3 * 3_600_000), now)).toBe('3h ago');
    expect(formatRelativeTime(ago(2 * 86_400_000), now)).toBe('2d ago');
  });

  it('falls back to the date after a week', () => {
    const old = new Date(now.getTime() - 10 * 86_400_000);
    expect(formatRelativeTime(old, now)).toBe(old.toLocaleDateString());
  });
});
