import { useEffect, useRef, useState } from 'react';
import { toast } from '@/components/ui/toast';
import { splitVideo } from '@/lib/split-video';
import {
  percentOf,
  type RecordingTime,
  rankRecordings,
} from '@/lib/video-metadata';
import { fileFingerprint } from '@/lib/video-sync';

export type Recording = {
  file: File;
  url: string;
  /** Its sound, when that has to be played apart. */
  soundUrl: string | null;
  key: string;
  time: RecordingTime | null;
};

/** Only Chrome and its relatives need a video split, and only they say so. */
const isChromium = () => 'userAgentData' in navigator;

/**
 * The video picked for a match. It never leaves the device: the page plays
 * the picked file itself. Of several files, the one whose filming time fits
 * the match best; nothing is decoded to find it.
 */
export function useRecording(
  played: { startMs: number; endMs: number } | null
) {
  const [recording, setRecording] = useState<Recording | null>(null);
  // A newer pick supersedes a slow ranking still in flight.
  const pickSeq = useRef(0);

  useEffect(() => {
    if (!recording) return;
    return () => {
      URL.revokeObjectURL(recording.url);
      if (recording.soundUrl) URL.revokeObjectURL(recording.soundUrl);
    };
  }, [recording]);

  const pick = async (files: File[]) => {
    if (!played) return;
    const seq = ++pickSeq.current;
    const [best] = await rankRecordings(files, played.startMs, played.endMs);
    if (seq !== pickSeq.current || !best) return;
    const { file, time, fit } = best;
    const split = isChromium() ? await splitVideo(file) : null;
    if (seq !== pickSeq.current) return;
    setRecording({
      file,
      time,
      url: URL.createObjectURL(split?.picture ?? file),
      soundUrl: split && URL.createObjectURL(split.sound),
      key: fileFingerprint(file),
    });
    if (files.length === 1) return;
    if (fit && fit.verdict !== 'unlikely') {
      toast.success(`${file.name} fits this match best`, {
        description:
          fit.verdict === 'partial'
            ? `Going by the times, it covers ${percentOf(fit)} of the match.`
            : `Picked from ${files.length} videos by when they were filmed.`,
      });
    } else {
      toast.warning(
        `Couldn’t tell which of the ${files.length} videos is this match`,
        { description: `Opened ${file.name}.` }
      );
    }
  };

  const remove = () => {
    pickSeq.current += 1;
    setRecording(null);
  };

  return { recording, pick, remove };
}
