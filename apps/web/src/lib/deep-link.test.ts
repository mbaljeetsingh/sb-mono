import { describe, expect, it } from 'vite-plus/test';
import { deepLinkRoute, pastedLinkRoute, smartAppBanner } from './deep-link';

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

describe('pastedLinkRoute', () => {
  it('routes a pasted scorer or watch link', () => {
    expect(pastedLinkRoute(`  ${APP}/m/01ABC?wt=t+k `, APP)).toBe(
      '/m/01ABC?wt=t+k'
    );
    expect(pastedLinkRoute(`${APP}/c/01ABC`, APP)).toBe('/c/01ABC');
  });

  it('finds the link in a whole message', () => {
    expect(
      pastedLinkRoute(`Score court 2 here: ${APP}/m/01ABC?wt=t. Thanks!`, APP)
    ).toBe('/m/01ABC?wt=t');
  });

  it('takes the link out of what the message wraps it in', () => {
    const link = `${APP}/m/01ABC?wt=xyz`;
    for (const text of [
      `Court 2 scorer: *${link}*`,
      `(${link})`,
      `<${link}>`,
      `"${link}"`,
      `~${link}~`,
      `Score here:${link}`,
      `_${link}_`,
      `${link}…`,
    ]) {
      expect(pastedLinkRoute(text, APP)).toBe('/m/01ABC?wt=xyz');
    }
  });

  it("keeps a scorer key's own _ and -", () => {
    expect(pastedLinkRoute(`${APP}/m/01ABC?wt=a-b_c_`, APP)).toBe(
      '/m/01ABC?wt=a-b_c_'
    );
    expect(pastedLinkRoute(`_${APP}/m/01ABC?wt=a-b_c__`, APP)).toBe(
      '/m/01ABC?wt=a-b_c_'
    );
  });

  it('takes the link without its https://', () => {
    expect(pastedLinkRoute('usescoreboard.app/m/01ABC', APP)).toBe('/m/01ABC');
  });

  it('refuses other sites and pages the app does not open', () => {
    expect(pastedLinkRoute('https://evil.example/m/01ABC', APP)).toBeNull();
    expect(
      pastedLinkRoute('evil.example/usescoreboard.app/m/x', APP)
    ).toBeNull();
    expect(pastedLinkRoute(`${APP}/m/01ABC/overlay`, APP)).toBeNull();
    expect(pastedLinkRoute('01ABC', APP)).toBeNull();
    expect(pastedLinkRoute('evilusescoreboard.app/m/01ABC', APP)).toBeNull();
    expect(pastedLinkRoute('x.usescoreboard.app/m/01ABC', APP)).toBeNull();
    expect(
      pastedLinkRoute('https://usescoreboard.app.evil.example/m/x', APP)
    ).toBeNull();
    expect(pastedLinkRoute('', APP)).toBeNull();
  });
});
