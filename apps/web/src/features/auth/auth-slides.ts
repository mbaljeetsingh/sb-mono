import type { SportId } from '@/lib/sports';

// What the auth carousel says, each slide drawn on a different sport's
// court so the panel shows the whole range while it talks.

export type AuthSlide = {
  title: string;
  description: string;
  sport: SportId;
  isDoubles: boolean;
  scores: { a: string; b: string };
};

const DOUBLES = { a1: 'Arjun', a2: 'Ravi', b1: 'Dev', b2: 'Sam' };
const SINGLES = { a1: 'Meera', a2: '', b1: 'Kiran', b2: '' };

export const slideNames = (isDoubles: boolean) => {
  const players = isDoubles ? DOUBLES : SINGLES;
  return {
    teamNames: isDoubles
      ? { a: 'Arjun / Ravi', b: 'Dev / Sam' }
      : { a: 'Meera', b: 'Kiran' },
    playerNames: players,
  };
};

export const AUTH_SLIDES: AuthSlide[] = [
  {
    title: 'Score any racquet sport',
    description:
      'Badminton, tennis, table tennis, pickleball, padel and squash, each with its governing rules built in.',
    sport: 'badminton',
    isDoubles: true,
    scores: { a: '14', b: '12' },
  },
  {
    title: 'Tap the court to score',
    description:
      'Tap the half that won the rally. Undo always says what it undoes.',
    sport: 'table-tennis',
    isDoubles: false,
    scores: { a: '7', b: '5' },
  },
  {
    title: 'Stream-ready overlays',
    description:
      'Paste one link into OBS and the live score sits on your stream, in the broadcast theme you pick.',
    sport: 'tennis',
    isDoubles: false,
    scores: { a: '30', b: '15' },
  },
  {
    title: 'Share a link, share the score',
    description:
      'Anyone with the link watches the score live. Nothing to install.',
    sport: 'pickleball',
    isDoubles: true,
    scores: { a: '6', b: '4' },
  },
  {
    title: 'A scoreboard for the venue TV',
    description:
      'Open the scoreboard on any screen at the venue. It follows every point.',
    sport: 'padel',
    isDoubles: true,
    scores: { a: '40', b: '30' },
  },
  {
    title: 'Keeps scoring offline',
    description:
      "Venue Wi-Fi drops? Points are saved on the device and sync when you're back online.",
    sport: 'squash',
    isDoubles: false,
    scores: { a: '5', b: '3' },
  },
];
