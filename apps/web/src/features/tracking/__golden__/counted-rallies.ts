// Two matches filmed from behind the court: where the tracking model saw the
// shuttle in 14 of their rallies ("ms,x,y" in a picture 1920 wide), how many
// shots each had, counted by hand, and when it was served and landed.

import type { Flight } from '../ball-path';
import filmed from './counted-rallies.json';

const WIDTH = 1920;

const flightOf = (spots: string): Flight =>
  spots.split(' ').map((spot) => {
    const [ms, x, y] = spot.split(',').map(Number);
    return { ms: ms!, x: x! / WIDTH, y: y! / WIDTH };
  });

export const countedMatches = filmed.map(({ court, rallies }) => ({
  court: {
    middle: court.middle / WIDTH,
    reach: court.reach / WIDTH,
    low: court.low / WIDTH,
  },
  rallies: rallies.map(({ counted, playedMs, scoredMs, flights }) => ({
    counted,
    playedMs: playedMs as [number, number],
    scoredMs,
    flights: flights.map(flightOf),
  })),
}));
