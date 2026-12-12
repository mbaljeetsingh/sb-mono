import { describe, expect, it } from 'vite-plus/test';
import { deepLinkRoute, smartAppBanner } from './deep-link';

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
  });

  it("routes the app's own pages and the old result link", () => {
    expect(deepLinkRoute(`${APP}/new?rematch=01ABC`, APP)).toBe(
      '/new?rematch=01ABC'
    );
    expect(deepLinkRoute(`${APP}/clubs`, APP)).toBe('/clubs');
    expect(deepLinkRoute(`${APP}/history/`, APP)).toBe('/history/');
    expect(deepLinkRoute(`${APP}/profile`, APP)).toBe('/profile');
    expect(deepLinkRoute(`${APP}/m/01ABC/saved`, APP)).toBe('/m/01ABC/saved');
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
    expect(deepLinkRoute(`${APP}/`, APP)).toBeNull();
    expect(deepLinkRoute(`${APP}/privacy`, APP)).toBeNull();
    expect(deepLinkRoute(`${APP}/d/x/overlay`, APP)).toBeNull();
    expect(deepLinkRoute(`${APP}/newer`, APP)).toBeNull();
  });

  it('rejects garbage', () => {
    expect(deepLinkRoute('not a url', APP)).toBeNull();
    expect(deepLinkRoute(`${APP}/m/x/control`, '')).toBeNull();
  });
});

describe('smartAppBanner', () => {
  it('hands a page the app opens to the app, with its query', () => {
    expect(smartAppBanner('1', APP, '/m/01ABC', { wt: 't k' })).toBe(
      `app-id=1, app-argument=${APP}/m/01ABC?wt=t+k`
    );
    expect(smartAppBanner('1', APP, '/m/01ABC/', {})).toBe(
      `app-id=1, app-argument=${APP}/m/01ABC`
    );
    expect(smartAppBanner('1', APP, '/clubs', {})).toBe(
      `app-id=1, app-argument=${APP}/clubs`
    );
  });

  it('keeps only plain query values', () => {
    expect(
      smartAppBanner('1', APP, '/new', { club: 'c1', x: { y: 1 }, z: null })
    ).toBe(`app-id=1, app-argument=${APP}/new?club=c1`);
  });

  it('just starts the app on a page it does not open', () => {
    expect(smartAppBanner('1', APP, '/', {})).toBe('app-id=1');
    expect(smartAppBanner('1', APP, '/m/x/overlay', undefined)).toBe(
      'app-id=1'
    );
    expect(smartAppBanner('1', APP, '/auth/signin', {})).toBe('app-id=1');
  });
});
