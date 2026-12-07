import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('treats the score sizes as font sizes, not colours', () => {
    expect(cn('text-base text-foreground', 'text-score-xl text-team-a')).toBe(
      'text-score-xl text-team-a'
    );
  });
});
