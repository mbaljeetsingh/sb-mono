import { useEffect, useRef, useState } from 'react';
import { toast } from '@/components/ui/toast';
import { splitVideo } from '@/lib/split-video';
import { findRecording } from '@/lib/find-recording';
import { percentOf, type RecordingTime } from '@/lib/video-metadata';
import { fileFingerprint, knownFingerprint } from '@/lib/video-sync';
import { linedUpFiles } from './use-anchors';

export type Recording = {
  file: File;
  url: string;
  /** Its sound, when that has to be played apart. */
  soundUrl: string | null;
  key: string;
  time: RecordingTime | null;
  /** It has the match's id in its name. */
  isNamed: boolean;
};

/** Only Chrome and its relatives need a video split, and only they say so. */
const isChromium = () => 'userAgentData' in navigator;

/**
 * The video picked for a match. It never leaves the device: the page plays
 * the picked file itself. Of several files, the one with the match's id in its
 * name, filmed while it was played, or lined up with it before; nothing is
 * decoded to find it.
 */
export function useRecording(
  matchId: string,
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
    const linedUp = linedUpFiles(matchId);
    const found = await findRecording(files, {
      id: matchId,
      linedUp,
      ...played,
    });
    if (seq !== pickSeq.current || !found) return;
    const { file, time, fit, foundBy } = found;
    const split = isChromium() ? await splitVideo(file) : null;
    if (seq !== pickSeq.current) return;
    setRecording({
      file,
      time,
      isNamed: foundBy === 'name',
      url: URL.createObjectURL(split?.picture ?? file),
      soundUrl: split && URL.createObjectURL(split.sound),
      key: knownFingerprint(file, linedUp) ?? fileFingerprint(file),
    });
    if (files.length === 1) return;
    if (foundBy === 'name' || foundBy === 'line-up') {
      toast.success(`${file.name} is this match’s video`, {
        description:
          foundBy === 'name'
            ? `Picked from ${files.length} videos by the match’s id in its name.`
            : `Picked from ${files.length} videos: it was lined up before.`,
      });
    } else if (foundBy === 'time' && fit) {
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
