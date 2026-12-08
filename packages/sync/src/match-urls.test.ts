import { describe, expect, it } from 'vitest';
import { dynamicUrls, matchUrls } from './match-urls';

const ORIGIN = 'https://scoreboard.example';

describe('matchUrls', () => {
  it('builds the watch links, which carry no key', () => {
    expect(matchUrls(ORIGIN, 'abc')).toEqual({
      hub: `${ORIGIN}/m/abc`,
      control: `${ORIGIN}/m/abc`,
      overlay: `${ORIGIN}/m/abc/overlay`,
      scoreboard: `${ORIGIN}/m/abc/scoreboard`,
    });
  });

  it('puts the scorer key on the control link only', () => {
    const urls = matchUrls(ORIGIN, 'abc', { scorerKey: 't/1' });
    expect(urls.control).toBe(`${ORIGIN}/m/abc?wt=t%2F1`);
    expect(urls.hub).toBe(`${ORIGIN}/m/abc`);
    expect(urls.overlay).toBe(`${ORIGIN}/m/abc/overlay`);
  });
});

describe('dynamicUrls', () => {
  it('builds the overlay link', () => {
    expect(dynamicUrls(ORIGIN, 'd1')).toEqual({
      overlay: `${ORIGIN}/d/d1/overlay`,
    });
  });
});
