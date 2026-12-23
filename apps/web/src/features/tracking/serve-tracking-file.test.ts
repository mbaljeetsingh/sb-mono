import { describe, expect, it } from 'vite-plus/test';
import { allowSignIn, serveTrackingFile } from './serve-tracking-file';

const bucket = {
  get: async (key: string) =>
    key === 'v1/model.gz' ? { body: new Blob(['packed']).stream() } : null,
};
const ROLES: Record<string, string> = { 'an-admin': 'admin', 'a-user': 'free' };
const roleOf = async (token: string) => ROLES[token] ?? null;

const ask = (authorization?: string, key = 'v1/model.gz') =>
  serveTrackingFile(
    new Request('https://example.com/api/tracking', {
      headers: authorization ? { Authorization: authorization } : {},
    }),
    { bucket, key, roleOf }
  );

describe('serveTrackingFile', () => {
  it('gives an admin the file, and nothing in between may keep it', async () => {
    const response = await ask('Bearer an-admin');
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('packed');
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it.each([
    ['nobody signed in', undefined, 401],
    ['a sign-in that isn’t genuine', 'Bearer made-up', 401],
    ['something else than a sign-in token', 'Basic an-admin', 401],
    ['an account that isn’t an admin', 'Bearer a-user', 403],
  ])('gives nothing to %s', async (_, authorization, status) => {
    const response = await ask(authorization);
    expect(response.status).toBe(status);
    expect(await response.text()).toBe('');
  });

  it('says so when there is no such file', async () => {
    expect((await ask('Bearer an-admin', 'v0/model.gz')).status).toBe(404);
  });

  it('can be asked by the phone app, whose page has another address', async () => {
    const before = allowSignIn();
    expect(before.headers.get('Access-Control-Allow-Headers')).toBe(
      'authorization'
    );
    for (const response of [before, await ask(), await ask('Bearer an-admin')])
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });
});
