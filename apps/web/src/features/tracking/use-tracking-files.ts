import { useEffect, useState } from 'react';
import { toast } from '@/components/ui/toast';
import {
  downloadTrackingFiles,
  keptTrackingFiles,
  type TrackingFiles,
} from '@/data/tracking-files';

type TrackingFilesOptions = {
  /** Without it, this device isn't even looked through. */
  canTrack: boolean;
  /** There is something to track now: downloads them if they aren't here. */
  isNeeded: boolean;
  /** Has to stay the same function: a new one starts the download over. */
  onFail: () => void;
};

/** What tracking runs on: from this device, or downloaded when it's first
 *  needed, for as long as it is. */
export function useTrackingFiles({
  canTrack,
  isNeeded,
  onFail,
}: TrackingFilesOptions) {
  /** Null when they aren't on this device, undefined until that's known. */
  const [files, setFiles] = useState<TrackingFiles | null>();
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    if (!canTrack) return;
    let isGone = false;
    void keptTrackingFiles().then((kept) => {
      if (!isGone) setFiles(kept);
    });
    return () => {
      isGone = true;
    };
  }, [canTrack]);

  const isDownloading = isNeeded && files === null;
  useEffect(() => {
    if (!isDownloading) return;
    const stop = new AbortController();
    downloadTrackingFiles(stop.signal, (share) =>
      setPercent(Math.round(share * 100))
    ).then(setFiles, (error: unknown) => {
      if (stop.signal.aborted) return;
      console.warn('[tracking] download', error);
      toast.error("Couldn't download tracking", {
        description: 'Check your connection and try again.',
      });
      onFail();
    });
    return () => {
      stop.abort();
      setPercent(0);
    };
  }, [isDownloading, onFail]);

  return {
    files: files ?? null,
    isMissing: files === null,
    /** Of the download under way. */
    percent: isDownloading ? percent : null,
  };
}
