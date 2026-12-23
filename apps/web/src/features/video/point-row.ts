import type { HighlightClip, PlayedPoint } from '@/lib/played-points';
import { isHighlight } from '@/lib/played-points';

export const clipTitle = (clip: HighlightClip): string => {
  const unit = clip.unit === 'set' ? 'Set' : 'Game';
  switch (clip.kind) {
    case 'match-point':
      return 'Match point';
    case 'game-point':
      return `${unit} ${clip.gameIndex + 1} won`;
    case 'point-saved':
      return `${clip.saved === 'match' ? 'Match' : clip.saved === 'set' ? 'Set' : 'Game'} point saved`;
    case 'clutch':
      return 'Clutch point';
    case 'long-rally':
      return clip.shots ? `Rally of about ${clip.shots} shots` : 'Long rally';
  }
};

/**
 * What a point's row says: the score it made, and what else it did. A point
 * that wins a tennis game puts the points back to 0–0, so its score is the
 * set's; a rally won by the side that wasn't serving can leave the score
 * alone (pickleball's side-out scoring). A long rally that was counted needs no
 * note: its row shows the shots.
 */
export const pointRow = (
  point: PlayedPoint
): { score: string; note: string | null } => {
  const { scoreBefore, scoreAfter, scoreText, unit } = point;
  const isTallyMoved =
    scoreAfter.a !== scoreBefore.a || scoreAfter.b !== scoreBefore.b;
  const isGameWon = unit === 'set' && isTallyMoved;
  const isNoPoint = unit === 'game' && !isTallyMoved;
  const isCounted = point.kind === 'long-rally' && point.shots !== undefined;
  return {
    score: isGameWon ? `${scoreAfter.a}–${scoreAfter.b}` : scoreText.after,
    note:
      isHighlight(point) && !isCounted
        ? clipTitle(point)
        : isGameWon
          ? 'Game'
          : isNoPoint
            ? 'No point'
            : null,
  };
};
