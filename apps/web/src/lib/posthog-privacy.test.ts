import { describe, expect, it } from 'vite-plus/test';
import type { CaptureResult } from 'posthog-js';
import { WITHHELD_MESSAGE, beforeSend, scrubPath } from './posthog-privacy';

const event = (properties: Record<string, unknown>) =>
  ({ uuid: 'u', event: '$autocapture', properties }) as CaptureResult;

describe('scrubPath', () => {
  it('drops match ids, query and hash', () => {
    expect(scrubPath('/m/01JABC/control?theme=x#a')).toBe('/m/:id/control');
    expect(scrubPath('/d/xyz/overlay')).toBe('/d/:id/overlay');
    expect(scrubPath('/new')).toBe('/new');
  });

  it('drops the co-scorer token the match page carries', () => {
    expect(scrubPath('/m/01JABC?wt=secret')).toBe('/m/:id');
    expect(
      scrubPath('https://scoreboard.beejaysoft.com/m/01JABC?wt=secret#x')
    ).toBe('https://scoreboard.beejaysoft.com/m/:id');
  });
});

describe('beforeSend', () => {
  it('scrubs URLs, emails and hrefs, keeps other props', () => {
    const out = beforeSend(
      event({
        $current_url: 'https://scoreboard.beejaysoft.com/m/01JABC/control?x=1',
        $referrer: 'https://scoreboard.beejaysoft.com/t/T1',
        note: 'mail a@b.com',
        $elements_chain: 'button:attr__href="/m/01JABC"text="x"',
        $elements: [{ text: 'Alice' }],
        name: 'Alice',
        count: 3,
      })
    );
    expect(out?.properties).toEqual({
      $current_url: 'https://scoreboard.beejaysoft.com/m/:id/control',
      $referrer: 'https://scoreboard.beejaysoft.com/t/:id',
      note: 'mail [email]',
      $elements_chain: 'button:text="x"',
      count: 3,
    });
  });

  it('withholds unknown exception messages', () => {
    const out = beforeSend(
      event({
        $exception_list: [
          { type: 'Error', value: 'Player "Alice" invalid' },
          { type: 'TypeError', value: 'x is not a function' },
        ],
      })
    );
    const list = out?.properties.$exception_list as { value: string }[];
    expect(list.map((e) => e.value)).toEqual([
      WITHHELD_MESSAGE,
      'is not a function',
    ]);
  });

  it('passes null through', () => {
    expect(beforeSend(null)).toBeNull();
  });
});
