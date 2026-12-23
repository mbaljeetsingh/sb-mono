// Gets a video made on this page to where people keep theirs: the browser's
// downloads, or a phone's share sheet.
import { nativeShareFiles, nativeWriteExport } from '@/app/native-shell';
import { toast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/errors';
import { isIPhoneOrIPad } from '@/lib/is-iphone-or-ipad';
import { isNative } from '@/lib/native';

/** How long a browser may take over a download: it can ask first, and a match
 *  is gigabytes to copy. */
export const COPY_MS = 3 * 60_000;

export const saveFailed = (what: string, error: unknown) => {
  console.warn(`[video] ${what}`, error);
  const isFull =
    error instanceof DOMException && error.name === 'QuotaExceededError';
  toast.error(what, {
    description: isFull
      ? 'There isn’t enough free space on this device.'
      : errorMessage(error),
    // It can take minutes to get here: nobody may be looking.
    duration: Infinity,
  });
};

const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), COPY_MS);
};

/** Opens a share sheet; false when it's closed without choosing. */
type Share = () => Promise<boolean>;

const shareInBrowser = async (files: File[]) => {
  try {
    await navigator.share({ files });
    return true;
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return false;
    }
    throw error;
  }
};

const openSheet = async (share: Share, ready: string) => {
  try {
    if (await share()) return;
  } catch (error: unknown) {
    saveFailed("Couldn't open the share sheet", error);
  }
  // Either way they're still here to save.
  offerSheet(share, ready);
};

const offerSheet = (share: Share, ready: string) =>
  toast.success(ready, {
    duration: Infinity,
    action: {
      label: 'Save or share',
      onAction: () => void openSheet(share, ready),
    },
  });

type HandOver = {
  /** Takes one as soon as it's made. */
  add: (blob: Blob, filename: string, signal: AbortSignal) => Promise<void>;
  /** All are made: `ready` says so, where they still have to be saved. */
  finish: (ready: string) => Promise<void>;
};

/** Hands over the videos of one save: `count` of them, if all can be made. */
export const startHandOver = (count: number): HandOver => {
  // A WebView ignores <a download>, so the app has only the share sheet.
  if (isNative) {
    const files: string[] = [];
    return {
      add: async (blob, filename, signal) => {
        files.push(await nativeWriteExport(blob, filename, signal));
      },
      finish: (ready) => openSheet(() => nativeShareFiles(files), ready),
    };
  }
  // An iPhone's browser saves one file per tap and drops the rest without a
  // word. Its share sheet takes several, but opens only on a tap.
  if (count > 1 && isIPhoneOrIPad() && 'canShare' in navigator) {
    const files: File[] = [];
    return {
      add: async (blob, filename) => {
        files.push(new File([blob], filename, { type: blob.type }));
      },
      finish: async (ready) => {
        offerSheet(() => shareInBrowser(files), ready);
      },
    };
  }
  // Those after the first land outside the click, so Chromium asks first.
  if (count > 1) {
    toast.info('If your browser asks to allow several downloads, allow it.');
  }
  return {
    add: async (blob, filename) => download(blob, filename),
    finish: async () => {},
  };
};
