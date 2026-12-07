import { useEffect, useRef, useState } from 'react';
import { toast } from '@/components/ui/toast';
import { fileFingerprint } from '@/lib/render-sync';
import {
  type RecordingTime,
  rankRecordings,
  readRecordingTime,
} from '@/lib/video-metadata';

export type Recording = {
  file: File;
  url: string;
  /** name|size — keys saved anchors and the per-file workspace. */
  key: string;
  time: RecordingTime | null;
};

type MatchWindow = { startMs: number; endMs: number } | null;

/** The local video file being rendered. Picking several files loads the one
 *  whose container timestamps fit the match best; nothing is decoded. */
export function useRecording(window: MatchWindow) {
  const [recording, setRecording] = useState<Recording | null>(null);
  // A newer pick supersedes a slow ranking or metadata read still in flight.
  const pickSeq = useRef(0);
  const url = recording?.url;

  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const mount = (file: File, time: RecordingTime | null | undefined) => {
    const seq = pickSeq.current;
    setRecording({
      file,
      url: URL.createObjectURL(file),
      key: fileFingerprint(file),
      time: time ?? null,
    });
    if (time !== undefined) return;
    void readRecordingTime(file).then((read) => {
      if (seq !== pickSeq.current) return;
      setRecording((r) => (r?.file === file ? { ...r, time: read } : r));
    });
  };

  /** Resolves the mounted file's key, or null when superseded or empty. */
  const pick = async (files: File[]): Promise<string | null> => {
    const seq = ++pickSeq.current;
    const [first] = files;
    if (!first) return null;
    if (files.length === 1) {
      mount(first, undefined);
      return fileFingerprint(first);
    }
    if (!window) {
      mount(first, undefined);
      toast.warning(`Couldn’t rank ${files.length} files without match data`, {
        description: `Loaded ${first.name}. Use “Change video” to pick another.`,
      });
      return fileFingerprint(first);
    }
    const [best] = await rankRecordings(files, window.startMs, window.endMs);
    if (seq !== pickSeq.current || !best) return null;
    mount(best.file, best.time);
    if (best.fit && best.fit.verdict !== 'unlikely') {
      toast.success(`${best.file.name} fits this match best`, {
        description: `Picked from ${files.length} files by recording time.`,
      });
    } else {
      toast.warning(
        `None of the ${files.length} files clearly fit this match`,
        {
          description: `Loaded ${best.file.name}. Check the timing note.`,
        }
      );
    }
    return fileFingerprint(best.file);
  };

  return { recording, pick };
}
