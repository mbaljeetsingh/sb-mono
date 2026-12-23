// All that tracking shows on the picture, on the page and in saved videos: where
// the ball flew, each shot as it's hit, and how many the rally has so far.

import type { Flight } from './ball-path';
import { type Context, drawTrail, EDGE } from './ball-trail';
import type { Rally } from './count-shots';
import { countAt, type DrawnRally, rallyAt } from './drawn-rallies';

export type Tracked = {
  flights: readonly Flight[];
  /** None until they're counted. */
  rallies: readonly DrawnRally[];
};

/** How long a shot is marked. */
const HIT_MS = 500;
const HIT_COLOR = '#ff5a52';

/** The app's dark theme (styles/theme.css), on a light page too. */
const CARD = 'rgb(21 26 22 / 0.92)';
const CARD_BORDER = '#35423a';
const TEXT = '#f2f5f2';
const MUTED_TEXT = '#a6b0a8';
const GREEN = '#57b174';

let fonts: { words: string; numbers: string } | null = null;
/** The page's own. */
const pageFonts = () => {
  if (!fonts) {
    const style = getComputedStyle(document.body);
    fonts = {
      words: style.fontFamily,
      numbers: style.getPropertyValue('--font-numeric'),
    };
  }
  return fonts;
};

const drawHits = (
  context: Context,
  shots: Rally,
  ms: number,
  thickness: number
) => {
  const { width } = context.canvas;
  context.font = `700 ${thickness * 6}px ${pageFonts().words}`;
  context.lineJoin = 'round';
  shots.forEach(({ ms: hitMs, at }, i) => {
    const age = (ms - hitMs) / HIT_MS;
    if (!at || age < 0 || age >= 1) return;
    const [x, y] = [at.x * width, at.y * width];
    const radius = thickness * (3 + 5 * age);
    const number = String(i + 1);
    const ring = new Path2D();
    ring.arc(x, y, radius, 0, 2 * Math.PI);
    context.globalAlpha = 1 - age ** 2;
    context.strokeStyle = EDGE;
    context.lineWidth = thickness * 1.6;
    context.stroke(ring);
    context.strokeText(number, x + radius, y - radius);
    context.strokeStyle = HIT_COLOR;
    context.lineWidth = thickness * 0.9;
    context.stroke(ring);
    context.fillStyle = HIT_COLOR;
    context.fillText(number, x + radius, y - radius);
  });
};

type Words = { text: string; font: string; color: string };

const widthOf = (context: Context, line: readonly Words[]): number =>
  line.reduce((width, { text, font }) => {
    context.font = font;
    return width + context.measureText(text).width;
  }, 0);

const writeLine = (
  context: Context,
  line: readonly Words[],
  x: number,
  y: number
) => {
  let at = x;
  for (const words of line) {
    context.fillStyle = words.color;
    context.font = words.font;
    context.fillText(words.text, at, y);
    at += context.measureText(words.text).width;
  }
};

/** Like "Point 20" over "6 shots". */
const linesAt = (rally: DrawnRally, ms: number, px: number): Words[][] => {
  const { count, isLongest } = countAt(rally, ms);
  const { words, numbers } = pageFonts();
  const small = `600 ${26 * px}px ${words}`;
  return [
    [
      { text: rally.name, font: small, color: MUTED_TEXT },
      { text: isLongest ? ' · Longest so far' : '', font: small, color: GREEN },
    ],
    [
      {
        text: String(count),
        font: `700 ${56 * px}px ${numbers}`,
        color: TEXT,
      },
      {
        text: count === 1 ? ' shot' : ' shots',
        font: `600 ${32 * px}px ${words}`,
        color: TEXT,
      },
    ],
  ];
};

/** On a card like the app's, clear of the score in every theme. */
const drawCount = (
  context: Context,
  rally: DrawnRally,
  ms: number,
  /** One pixel of a picture 1920 long, as the score's themes are made for. */
  px: number
) => {
  const { width, height } = context.canvas;
  // As wide from the first shot as it gets: it mustn't jump about while it
  // counts.
  const widest = linesAt(rally, rally.shots.at(-1)!.ms, px);
  const cardWidth =
    Math.max(...widest.map((line) => widthOf(context, line))) + 52 * px;
  const cardHeight = 122 * px;
  const x = width - 48 * px - cardWidth;
  // The score of an upright video can be as wide as the picture.
  const isUpright = height > width;
  const y = isUpright ? 140 * px : height - 48 * px - cardHeight;
  const card = new Path2D();
  card.roundRect(x, y, cardWidth, cardHeight, 20 * px);
  context.globalAlpha = countAt(rally, ms).opacity;
  context.fillStyle = CARD;
  context.fill(card);
  context.strokeStyle = CARD_BORDER;
  context.lineWidth = 2 * px;
  context.stroke(card);
  const [title, count] = linesAt(rally, ms, px);
  writeLine(context, title!, x + 26 * px, y + 42 * px);
  writeLine(context, count!, x + 26 * px, y + 99 * px);
};

export function drawTracking(
  context: Context,
  { flights, rallies }: Tracked,
  ms: number,
  /** Drawn as large as on a picture this long, if it's smaller: it would be too
   *  small to see. */
  minLength = 0
) {
  const { width, height } = context.canvas;
  const thickness = Math.max(width, minLength) * 0.0045;
  drawTrail(context, flights, ms, thickness);
  const rally = rallyAt(rallies, ms);
  if (!rally) return;
  context.save();
  drawHits(context, rally.shots, ms, thickness);
  drawCount(context, rally, ms, Math.max(width, height, minLength) / 1920);
  context.restore();
}
