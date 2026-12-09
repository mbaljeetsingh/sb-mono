import { describe, expect, it } from 'vite-plus/test';
import {
  courtOrientationFor,
  layoutModeFor,
  nativeLayoutFor,
  seatedOrientation,
} from './layout-mode';

const touch = (width: number, height: number) =>
  layoutModeFor({ width, height, isFinePointer: false });
const mouse = (width: number, height: number) =>
  layoutModeFor({ width, height, isFinePointer: true });

describe('layoutModeFor', () => {
  it('matches the README frames', () => {
    expect(touch(360, 780)).toBe('compact-portrait'); // Android
    expect(touch(375, 667)).toBe('compact-portrait'); // iPhone SE
    expect(touch(393, 852)).toBe('compact-portrait'); // Safari tab
    expect(touch(874, 402)).toBe('compact-landscape'); // iPhone 16 Pro
    expect(touch(1180, 820)).toBe('regular'); // iPad
    expect(mouse(1440, 820)).toBe('desktop'); // browser
  });

  it('checks desktop, then compact landscape, compact portrait, regular', () => {
    expect(mouse(1200, 450)).toBe('compact-landscape'); // short desktop window
    expect(touch(320, 820)).toBe('compact-portrait'); // narrow Split View
    expect(touch(1366, 1024)).toBe('regular'); // big iPad, touch
    expect(mouse(900, 700)).toBe('regular'); // narrow desktop window
    expect(touch(560, 560)).toBe('regular'); // square, not taller than wide
  });
});

describe('courtOrientationFor', () => {
  it('runs the court top to bottom only when the screen is tall', () => {
    expect(
      courtOrientationFor('compact-portrait', { width: 360, height: 780 })
    ).toBe('portrait');
    expect(courtOrientationFor('regular', { width: 820, height: 1180 })).toBe(
      'portrait'
    );
    expect(courtOrientationFor('regular', { width: 1180, height: 820 })).toBe(
      'landscape'
    );
    expect(courtOrientationFor('desktop', { width: 1440, height: 820 })).toBe(
      'landscape'
    );
  });
});

describe('seatedOrientation', () => {
  it('turns only a desktop court, and only from behind', () => {
    expect(seatedOrientation('desktop', 'landscape', 'end')).toBe('portrait');
    expect(seatedOrientation('desktop', 'landscape', 'side')).toBe('landscape');
    expect(seatedOrientation('desktop', 'landscape', null)).toBe('landscape');
  });

  it('leaves phones and tablets to the way they are held', () => {
    expect(seatedOrientation('regular', 'landscape', 'end')).toBe('landscape');
    expect(seatedOrientation('compact-landscape', 'landscape', 'end')).toBe(
      'landscape'
    );
    expect(seatedOrientation('compact-portrait', 'portrait', 'side')).toBe(
      'portrait'
    );
  });
});

describe('nativeLayoutFor', () => {
  it("maps the web's rules onto the app's layouts", () => {
    expect(nativeLayoutFor(390, 844)).toBe('compact-portrait');
    expect(nativeLayoutFor(844, 390)).toBe('compact-landscape');
    // iPad: roomier portrait held upright, compact landscape on its side.
    expect(nativeLayoutFor(820, 1180)).toBe('regular');
    expect(nativeLayoutFor(1180, 820)).toBe('compact-landscape');
    // Split screen: short and tall stays portrait; square is portrait.
    expect(nativeLayoutFor(400, 450)).toBe('compact-portrait');
    expect(nativeLayoutFor(450, 450)).toBe('compact-portrait');
    expect(nativeLayoutFor(700, 700)).toBe('regular');
  });
});
