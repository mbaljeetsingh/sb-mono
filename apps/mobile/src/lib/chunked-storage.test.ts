import { describe, expect, it } from 'vite-plus/test';
import {
  type SecureBackend,
  createChunkedStorage,
  secureKey,
} from './chunked-storage';

const fakeSecure = () => {
  const data = new Map<string, string>();
  const backend: SecureBackend = {
    getItemAsync: async (key) => data.get(key) ?? null,
    setItemAsync: async (key, value) => {
      if (!/^[A-Za-z0-9._-]+$/.test(key)) throw new Error(`invalid key ${key}`);
      data.set(key, value);
    },
    deleteItemAsync: async (key) => void data.delete(key),
  };
  return { data, backend };
};

describe('createChunkedStorage', () => {
  it('returns null for a key never written', async () => {
    const { backend } = fakeSecure();
    expect(await createChunkedStorage(backend).getItem('sb-auth')).toBeNull();
  });

  it('splits a long value into chunks and joins it back', async () => {
    const { data, backend } = fakeSecure();
    const storage = createChunkedStorage(backend, 4);
    await storage.setItem('sb-auth', 'abcdefghij');
    expect(data.get('sb-auth.n')).toBe('3');
    expect(data.get('sb-auth.2')).toBe('ij');
    expect(await storage.getItem('sb-auth')).toBe('abcdefghij');
  });

  it('never cuts a surrogate pair', async () => {
    const { data, backend } = fakeSecure();
    const storage = createChunkedStorage(backend, 2);
    const value = 'a🏸b🎾c';
    await storage.setItem('k', value);
    expect(data.get('k.0')).toBe('a🏸');
    expect(await storage.getItem('k')).toBe(value);
  });

  it('removes the leftover chunks when a value shrinks', async () => {
    const { data, backend } = fakeSecure();
    const storage = createChunkedStorage(backend, 2);
    await storage.setItem('k', '123456');
    await storage.setItem('k', '12');
    expect([...data.keys()].sort()).toEqual(['k.0', 'k.n']);
    expect(await storage.getItem('k')).toBe('12');
  });

  it('stores an empty string as zero chunks', async () => {
    const { backend } = fakeSecure();
    const storage = createChunkedStorage(backend);
    await storage.setItem('k', '');
    expect(await storage.getItem('k')).toBe('');
  });

  it('removes every chunk and the count', async () => {
    const { data, backend } = fakeSecure();
    const storage = createChunkedStorage(backend, 2);
    await storage.setItem('k', '12345');
    await storage.removeItem('k');
    expect(data.size).toBe(0);
    expect(await storage.getItem('k')).toBeNull();
  });

  it('reads a value with a missing chunk as absent', async () => {
    const { data, backend } = fakeSecure();
    const storage = createChunkedStorage(backend, 2);
    await storage.setItem('k', '1234');
    data.delete('k.1');
    expect(await storage.getItem('k')).toBeNull();
  });

  it('maps characters SecureStore rejects', async () => {
    expect(secureKey('sb-127-auth-token:code-verifier')).toBe(
      'sb-127-auth-token_code-verifier'
    );
    const { backend } = fakeSecure();
    const storage = createChunkedStorage(backend);
    await storage.setItem('a:b/c', 'v');
    expect(await storage.getItem('a:b/c')).toBe('v');
  });
});
