import type { Flight } from '@/features/tracking/ball-path';

/** What the player shows and plays: videos are saved like that. */
export type Shown = {
  withScore: boolean;
  /** Where the ball flew; null is without. */
  flights: readonly Flight[] | null;
  withSound: boolean;
};

export const isSameShown = (a: Shown, b: Shown): boolean =>
  a.withScore === b.withScore &&
  a.flights === b.flights &&
  a.withSound === b.withSound;

/** Nothing on it and nothing left out: the whole video is the picked file. */
export const isFileItself = ({ withScore, flights, withSound }: Shown) =>
  !withScore && flights === null && withSound;

/** Like "score, no tracking, sound". */
export const describeShown = (
  { withScore, flights, withSound }: Shown,
  canTrack: boolean
): string =>
  [
    { name: 'score', isIn: withScore },
    ...(canTrack ? [{ name: 'tracking', isIn: flights !== null }] : []),
    { name: 'sound', isIn: withSound },
  ]
    .map(({ name, isIn }) => (isIn ? name : `no ${name}`))
    .join(', ');

/** Ends a saved video's name. */
export const nameEnding = ({ withScore, flights }: Shown): string =>
  `${withScore ? '-score' : ''}${flights ? '-tracking' : ''}`;
