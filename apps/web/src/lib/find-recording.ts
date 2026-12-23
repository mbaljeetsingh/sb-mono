import { type RankedRecording, rankRecordings } from './video-metadata';
import { isNamedFor, knownFingerprint } from './video-sync';

/** What says that a file is the match's video, if anything does. */
type FoundBy = 'name' | 'time' | 'line-up' | null;

/** The match's video among the files picked for it. */
export const findRecording = async (
  files: readonly File[],
  match: {
    id: string;
    startMs: number;
    endMs: number;
    /** The files it was lined up with, by fingerprint, the last one last. */
    linedUp: readonly string[];
  }
): Promise<(RankedRecording & { foundBy: FoundBy }) | null> => {
  // The clips saved of a video have its name with more after it. Only the named
  // files are read, if there are any: one still in the cloud has to be fetched.
  const named = files
    .filter((file) => isNamedFor(match.id, file))
    .sort((a, b) => a.name.length - b.name.length);
  const ranked = await rankRecordings(
    named.length > 0 ? named : files,
    match.startMs,
    match.endMs
  );
  const [first] = ranked;
  if (!first) return null;
  if (named.length > 0) return { ...first, foundBy: 'name' };
  const verdict = first.fit?.verdict ?? 'unlikely';
  // A time that fits goes first: a line-up can have been a mistake.
  if (verdict !== 'likely') {
    const place = ({ file }: RankedRecording) =>
      match.linedUp.indexOf(knownFingerprint(file, match.linedUp) ?? '');
    const last = ranked.reduce((a, b) => (place(b) > place(a) ? b : a));
    if (place(last) >= 0) return { ...last, foundBy: 'line-up' };
  }
  return { ...first, foundBy: verdict === 'unlikely' ? null : 'time' };
};
