import { describe, expect, it } from 'vite-plus/test';
import { deepLinkRoute } from './deep-link';

const APP = 'https://usescoreboard.app';

describe('deepLinkRoute', () => {
  it('routes the match page and the old control link', () => {
    expect(deepLinkRoute(`${APP}/m/01ABC?wt=t`, APP)).toBe('/m/01ABC?wt=t');
    expect(deepLinkRoute(`${APP}/m/01ABC/`, APP)).toBe('/m/01ABC/');
    expect(deepLinkRoute(`${APP}/m/01ABC/control`, APP)).toBe(
      '/m/01ABC/control'
    );
  });

  it('routes a club page', () => {
    expect(deepLinkRoute(`${APP}/c/01ABC`, APP)).toBe('/c/01ABC');
    expect(deepLinkRoute(`${APP}/c/01ABC/extra`, APP)).toBeNull();
    expect(deepLinkRoute(`${APP}/clubs`, APP)).toBeNull();
  });

  it('keeps the query string and hash', () => {
    expect(deepLinkRoute(`${APP}/m/x/control?token=t#top`, APP)).toBe(
      '/m/x/control?token=t#top'
    );
  });

  it('rejects other hosts, even lookalikes', () => {
    expect(deepLinkRoute('https://evil.example/m/x/control', APP)).toBeNull();
    expect(
      deepLinkRoute('https://usescoreboard.app.evil.example/m/x/control', APP)
    ).toBeNull();
  });

  it('rejects paths the shell does not claim', () => {
    expect(deepLinkRoute(`${APP}/m/x/overlay`, APP)).toBeNull();
    expect(deepLinkRoute(`${APP}/m/x/render`, APP)).toBeNull();
    expect(deepLinkRoute(`${APP}/auth/callback?code=1`, APP)).toBeNull();
    expect(deepLinkRoute(`${APP}/m/x/control/extra`, APP)).toBeNull();
  });

  it('rejects garbage', () => {
    expect(deepLinkRoute('not a url', APP)).toBeNull();
    expect(deepLinkRoute(`${APP}/m/x/control`, '')).toBeNull();
  });
});
