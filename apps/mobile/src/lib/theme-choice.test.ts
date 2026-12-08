import { describe, expect, it } from 'vite-plus/test';
import { parseThemeChoice } from './theme-choice';

describe('parseThemeChoice', () => {
  it('defaults to dark', () => {
    expect(parseThemeChoice(undefined)).toBe('dark');
    expect(parseThemeChoice('"sepia"')).toBe('dark');
    expect(parseThemeChoice('light')).toBe('dark');
  });

  it('reads the stored JSON choice', () => {
    expect(parseThemeChoice('"light"')).toBe('light');
    expect(parseThemeChoice('"system"')).toBe('system');
  });
});
