import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';
import { clearScratchFiles, openScratchFile } from './scratch-file';

// The browser's private storage, in memory. As there, what is written is only
// in the file once its stream is closed, and until then the file can't go.
let files: Map<string, string>;
let open: Set<string>;
let locks: Set<string>;

class FileHandle {
  constructor(private name: string) {}
  async createWritable() {
    const { name } = this;
    let written = '';
    open.add(name);
    return new WritableStream<{ data: string }>({
      write: ({ data }) => {
        written += data;
      },
      close: () => {
        files.set(name, written);
        open.delete(name);
      },
      abort: () => {
        open.delete(name);
      },
    });
  }
  async getFile() {
    return new Blob([files.get(this.name) ?? '']);
  }
}

const folder = {
  getFileHandle: async (name: string) => {
    files.set(name, '');
    return new FileHandle(name);
  },
  removeEntry: async (name: string) => {
    if (open.has(name)) throw new Error('NoModificationAllowedError');
    files.delete(name);
  },
  keys: async function* () {
    yield* files.keys();
  },
};

type Held = (lock: object | null) => unknown;

const lockManager = {
  request: async (name: string, ...rest: [Held] | [object, Held]) => {
    const held = rest.at(-1) as Held;
    if (locks.has(name)) return held(null);
    locks.add(name);
    await held({ name });
    locks.delete(name);
  },
};

beforeEach(() => {
  files = new Map();
  open = new Set();
  locks = new Set();
  vi.stubGlobal('window', { isSecureContext: true });
  vi.stubGlobal('FileSystemFileHandle', FileHandle);
  vi.stubGlobal('navigator', {
    storage: { getDirectory: async () => folder },
    locks: lockManager,
  });
});
afterEach(() => vi.unstubAllGlobals());

const chunk = (data: string) => ({ type: 'write' as const, data });

describe('openScratchFile', () => {
  it('has what was written once it is closed', async () => {
    const scratch = await openScratchFile();
    const writer = scratch!.writable.getWriter();
    await writer.write(chunk('a whole '));
    await writer.write(chunk('match'));
    await writer.close();
    const blob = await scratch!.read();
    expect(await blob.text()).toBe('a whole match');
    expect(blob.type).toBe('video/mp4');

    await scratch!.remove();
    expect(files.size).toBe(0);
    expect(locks.size).toBe(0);
  });

  it('leaves nothing behind when making the video is cut off', async () => {
    const scratch = await openScratchFile();
    // Still held by what was writing, as by the video library.
    const writer = scratch!.writable.getWriter();
    await writer.write(chunk('half a match'));
    await scratch!.remove();
    expect(open.size).toBe(0);
    expect(files.size).toBe(0);
    expect(locks.size).toBe(0);
    // It may only notice now.
    await expect(writer.write(chunk('more'))).rejects.toThrow('removed');
  });

  it('is null where a page can’t write to disk', async () => {
    vi.stubGlobal('FileSystemFileHandle', undefined);
    expect(await openScratchFile()).toBeNull();
  });
});

describe('clearScratchFiles', () => {
  it('deletes those of tabs that are gone, and no others', async () => {
    await openScratchFile();
    const [inUse] = files.keys();
    files.set('match-video-1.mp4', 'left by a tab that was closed');
    files.set('match-video-2.mp4.crswap', 'left while it was being written');
    files.set('another-file', '');
    await clearScratchFiles();
    expect([...files.keys()]).toEqual([inUse, 'another-file']);
  });
});
