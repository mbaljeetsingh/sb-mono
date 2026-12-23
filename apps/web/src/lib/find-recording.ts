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
  // Only these are read, if there are any: a file still in the cloud has to be
  // fetched for it.
  const named = files.filter((file) => isNamedFor(match.id, file));
  const ranked = await rankRecordings(
    named.length > 0 ? named : files,
    match.startMs,
    match.endMs
  );
  const isFilmed = ({ fit }: RankedRecording) => (fit?.coverage ?? 0) > 0.5;
  const lineUp = ({ file }: RankedRecording) =>
    match.linedUp.indexOf(knownFingerprint(file, match.linedUp) ?? '');
  // Filmed for most of the match, then lined up with it, the last one first: a
  // line-up can have been a mistake. Else what has the most of the match in it.
  const [best] = ranked.sort(
    (a, b) => Number(isFilmed(b)) - Number(isFilmed(a)) || lineUp(b) - lineUp(a)
  );
  if (!best) return null;
  if (named.length > 0) return { ...best, foundBy: 'name' };
  if (!isFilmed(best) && lineUp(best) >= 0)
    return { ...best, foundBy: 'line-up' };
  const isOff = !best.fit || best.fit.verdict === 'unlikely';
  return { ...best, foundBy: isOff ? null : 'time' };
};
