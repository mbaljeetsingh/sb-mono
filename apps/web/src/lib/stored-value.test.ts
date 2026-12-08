import { describe, expect, it } from 'vite-plus/test';
import { parseJson, resolveStored } from './stored-value';

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

describe('resolveStored', () => {
  it('returns the parsed JSON value', () => {
    expect(resolveStored(parseJson('["a","b"]'), [])).toEqual(['a', 'b']);
    expect(resolveStored(parseJson('"dark"'), 'system')).toBe('dark');
    expect(resolveStored(parseJson('false'), true)).toBe(false);
  });

  it('falls back on unparseable values', () => {
    expect(resolveStored(parseJson('dark'), 'system')).toBe('system');
    expect(resolveStored(parseJson('{'), 1)).toBe(1);
  });

  it('falls back when the validator rejects the shape', () => {
    expect(resolveStored(parseJson('null'), [], isStringList)).toEqual([]);
    expect(resolveStored(parseJson('[1,2]'), [], isStringList)).toEqual([]);
    expect(resolveStored(parseJson('["x"]'), [], isStringList)).toEqual(['x']);
  });

  it('keeps a stored null when there is no validator', () => {
    expect(resolveStored(parseJson('null'), 'x')).toBeNull();
  });
});
