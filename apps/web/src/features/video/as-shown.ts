import type { Tracked } from '@/features/tracking/draw-tracking';
import type { Part } from '@/lib/played-parts';
import type { SnapshotPlanEntry } from '@/lib/snapshot-plan';

/** What the player shows and plays: videos are saved like that. */
export type Shown = {
  /** When each score shows; null is without. */
  scores: readonly SnapshotPlanEntry[] | null;
  /** What tracking found; null is without. */
  tracked: Tracked | null;
  withSound: boolean;
  /** What's left of the match without its breaks; null is all of it. */
  parts: readonly Part[] | null;
};

export const isSameShown = (a: Shown, b: Shown): boolean =>
  a.tracked === b.tracked &&
  a.withSound === b.withSound &&
  JSON.stringify([a.scores, a.parts]) === JSON.stringify([b.scores, b.parts]);

/** Nothing on it and nothing left out: the whole video is the picked file. */
export const isFileItself = ({
  scores,
  tracked,
  withSound,
  parts,
}: Shown): boolean =>
  scores === null && tracked === null && withSound && parts === null;

/** Like "score, no tracking, sound". */
export const describeShown = (
  { scores, tracked, withSound, parts }: Shown,
  canTrack: boolean
): string =>
  [
    { name: 'score', isIn: scores !== null },
    ...(canTrack ? [{ name: 'tracking', isIn: tracked !== null }] : []),
    { name: 'sound', isIn: withSound },
    ...(parts ? [{ name: 'breaks', isIn: false }] : []),
  ]
    .map(({ name, isIn }) => (isIn ? name : `no ${name}`))
    .join(', ');

/** Ends a saved video's name. */
export const nameEnding = ({ scores, tracked }: Shown): string =>
  `${scores ? '-score' : ''}${tracked ? '-tracking' : ''}`;
