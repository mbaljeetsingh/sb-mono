import { describe, expect, it } from 'vite-plus/test';
import {
  bundleToApply,
  liveUpdateManifestSchema,
  shouldDownload,
  type LocalBundle,
} from './live-update';

const latest = {
  id: 'b2',
  url: 'https://usescoreboard.app/ota/b2.zip',
  checksum: 'a'.repeat(64),
};

describe('liveUpdateManifestSchema', () => {
  it('accepts a manifest and refuses one without a sha256', () => {
    expect(liveUpdateManifestSchema.safeParse(latest).success).toBe(true);
    expect(
      liveUpdateManifestSchema.safeParse({ ...latest, checksum: 'abc' }).success
    ).toBe(false);
  });
});

describe('shouldDownload', () => {
  it('skips the bundle already running', () => {
    expect(shouldDownload(latest, 'b2', [])).toBe(false);
  });

  it('downloads a newer bundle once', () => {
    expect(shouldDownload(latest, 'b1', [])).toBe(true);
    const local: LocalBundle[] = [
      { id: 'x', version: 'b2', status: 'pending' },
    ];
    expect(shouldDownload(latest, 'b1', local)).toBe(false);
  });

  it('never fetches a bundle that failed again', () => {
    const local: LocalBundle[] = [{ id: 'x', version: 'b2', status: 'error' }];
    expect(shouldDownload(latest, 'b1', local)).toBe(false);
  });

  it('fetches again one the plugin deleted', () => {
    const local: LocalBundle[] = [
      { id: 'x', version: 'b2', status: 'deleted' },
    ];
    expect(shouldDownload(latest, 'b1', local)).toBe(true);
  });
});

describe('bundleToApply', () => {
  const local: LocalBundle[] = [
    { id: 'x', version: 'b2', status: 'pending' },
    { id: 'y', version: 'b3', status: 'error' },
  ];

  it('switches to the bundle waiting', () => {
    expect(bundleToApply('x', 'builtin', local)).toBe('x');
  });

  it('does nothing once it is running, or with none waiting', () => {
    expect(bundleToApply('x', 'x', local)).toBeNull();
    expect(bundleToApply(null, 'builtin', local)).toBeNull();
  });

  it('never switches to a bundle that failed or is gone', () => {
    expect(bundleToApply('y', 'builtin', local)).toBeNull();
    expect(bundleToApply('z', 'builtin', local)).toBeNull();
  });
});
