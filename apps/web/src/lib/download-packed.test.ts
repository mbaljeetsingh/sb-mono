import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { downloadPacked } from './download-packed';

const TEXT = 'export const answer = 42;\n'.repeat(500);
const pack = async (text: string) =>
  new Response(
    new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
  ).arrayBuffer();
const answerWith = (body: BodyInit | null, status = 200) =>
  vi.stubGlobal('fetch', async () => new Response(body, { status }));

describe('downloadPacked', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('unpacks the file, with its type, and counts what arrived', async () => {
    const packed = await pack(TEXT);
    answerWith(packed);
    let bytes = 0;
    const file = await downloadPacked('/file.gz', {
      type: 'text/javascript',
      onBytes: (count) => {
        bytes += count;
      },
    });
    expect(await file.text()).toBe(TEXT);
    expect(file.type).toBe('text/javascript');
    expect(bytes).toBe(packed.byteLength);
  });

  it('fails when the server refuses', async () => {
    answerWith(null, 401);
    await expect(downloadPacked('/file.gz', { type: '' })).rejects.toThrow(
      '401'
    );
  });

  it('fails on a file that is cut short', async () => {
    const packed = await pack(TEXT);
    answerWith(packed.slice(0, packed.byteLength - 20));
    await expect(downloadPacked('/file.gz', { type: '' })).rejects.toThrow();
  });
});
