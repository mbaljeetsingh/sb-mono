// Files in the browser's private storage, for making a video too big to hold
// in memory (a whole match comes to gigabytes). No other site or app can see
// them: the user gets a video by saving it from here.

/** Before a file's own part; `.crswap` follows it while it's written. */
const NAME = /^match-video.*?\.mp4/;

export type ScratchFile = {
  writable: WritableStream<FileSystemWriteChunkType>;
  /** What was written, once `writable` is closed. Read from disk as needed. */
  read: () => Promise<Blob>;
  /** Any time: what's still being written goes too. */
  remove: () => Promise<void>;
};

/** Tells other tabs that a file is in use. Resolves to what lets go of it; the
 *  browser lets go of a tab's locks when the tab goes. */
const hold = (name: string) =>
  new Promise<() => void>((resolve, reject) => {
    navigator.locks
      .request(name, () => new Promise<void>((release) => resolve(release)))
      .catch(reject);
  });

/** Null where a page can't write to disk (Safari before 26, some private
 *  windows). */
export const openScratchFile = async (): Promise<ScratchFile | null> => {
  if (
    // Neither locks nor storage on a page that isn't secure.
    !window.isSecureContext ||
    typeof FileSystemFileHandle === 'undefined' ||
    !('createWritable' in FileSystemFileHandle.prototype)
  ) {
    return null;
  }
  // One of its own each time: the browser may still be copying the last.
  const name = `match-video-${crypto.randomUUID()}.mp4`;
  const release = await hold(name);
  try {
    const folder = await navigator.storage.getDirectory();
    const file = await folder.getFileHandle(name, { create: true });
    // The file can't go while it's open, and only who holds its writer can
    // give it up: what makes the video gets a stream of its own to hold.
    const writer = (await file.createWritable()).getWriter();
    return {
      writable: new WritableStream<FileSystemWriteChunkType>({
        write: (chunk) => writer.write(chunk),
        close: () => writer.close(),
        abort: (reason) => writer.abort(reason),
      }),
      read: async () => (await file.getFile()).slice(0, undefined, 'video/mp4'),
      remove: async () => {
        try {
          await writer.abort(new Error('The file was removed.'));
          await folder.removeEntry(name);
        } catch (error: unknown) {
          // It goes the next time a match is opened.
          console.warn('[scratch-file]', error);
        }
        release();
      },
    };
  } catch (error: unknown) {
    console.warn('[scratch-file]', error);
    release();
    return null;
  }
};

/** Deletes those left behind by tabs that were closed or crashed. */
export const clearScratchFiles = async (): Promise<void> => {
  try {
    const folder = await navigator.storage.getDirectory();
    for await (const entry of folder.keys()) {
      const [name] = NAME.exec(entry) ?? [];
      if (!name) continue;
      await navigator.locks.request(name, { ifAvailable: true }, (lock) =>
        lock ? folder.removeEntry(entry) : undefined
      );
    }
  } catch {
    // No such storage (some private windows), or none that a page can list.
  }
};
