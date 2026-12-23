import { Check } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useRescuedFocus } from '@/hooks/use-rescued-focus';
import { percentOf, type RecordingFit } from '@/lib/video-metadata';
import { pointRow } from './point-row';
import type { LineUp, LineUpStep } from './use-line-up';
import { VideoPicker } from './video-picker';

const stamp = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

type LineUpCardProps = {
  step: LineUpStep;
  lineUp: LineUp;
  gameCount: number;
  fit: RecordingFit | null;
  /** When the match was played. */
  playedAtMs: number;
  /** This game was lined up before. */
  isRedo: boolean;
  /** A game is lined up already, so this one goes by it. */
  isByOtherGame: boolean;
  team: (side: 'A' | 'B') => string;
  onFiles: (files: File[]) => void;
};

/** Does this point end here? One yes per game places all of its points. Keyed
 *  by the point by its parent, so that each question is read out. */
export function LineUpCard({
  step,
  lineUp,
  gameCount,
  fit,
  playedAtMs,
  isRedo,
  isByOtherGame,
  team,
  onFiles,
}: LineUpCardProps) {
  const question = useRescuedFocus<HTMLHeadingElement>();
  const { game, pointIndex, start, isSingle } = step;
  const point = game.points[pointIndex];
  if (!point) return null;
  const { score, note } = pointRow(point);
  const unit = `${point.unit === 'set' ? 'Set' : 'Game'} ${game.index + 1}`;
  const isMany = gameCount > 1;
  const isOutside = isMany && start.kind === 'outside';

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-card p-4 text-card-foreground">
      <div className="flex flex-col gap-1">
        <h3
          ref={question}
          tabIndex={-1}
          className="text-lg font-bold outline-none"
        >
          {isMany ? `${unit}: does` : 'Does'} point {pointIndex + 1} end here?
        </h3>
        <p className="text-sm">
          {team(point.side)} won it
          {note === 'No point' ? ', and the score stayed' : ':'}{' '}
          <span className="font-semibold tabular-nums">{score}</span>.
        </p>
      </div>
      <LineUpHint
        step={step}
        unit={unit}
        fit={fit}
        playedAtMs={playedAtMs}
        isRedo={isRedo}
        isByOtherGame={isByOtherGame}
        isMany={isMany}
        onFiles={onFiles}
      />
      {isOutside && (
        <Button className="h-12 text-base" onClick={lineUp.skip}>
          {unit} isn’t in this video
        </Button>
      )}
      <Button
        className="h-12 text-base"
        variant={isOutside ? 'outline' : 'default'}
        onClick={lineUp.confirm}
      >
        <Check data-icon="inline-start" />
        Yes, it ends here
      </Button>
      <div className="flex flex-wrap justify-center gap-1">
        {pointIndex + 1 < game.points.length && (
          <Button variant="ghost" size="lg" onClick={lineUp.useNextPoint}>
            Use point {pointIndex + 2} instead
          </Button>
        )}
        {isMany && !isOutside && (
          <Button variant="ghost" size="lg" onClick={lineUp.skip}>
            {unit} isn’t in this video
          </Button>
        )}
        {isSingle && (
          <Button variant="ghost" size="lg" onClick={lineUp.cancel}>
            Cancel
          </Button>
        )}
      </div>
    </section>
  );
}

function LineUpHint({
  step,
  unit,
  fit,
  playedAtMs,
  isRedo,
  isByOtherGame,
  isMany,
  onFiles,
}: Pick<
  LineUpCardProps,
  'step' | 'fit' | 'playedAtMs' | 'isRedo' | 'isByOtherGame' | 'onFiles'
> & {
  unit: string;
  isMany: boolean;
}) {
  const how = 'Play it and tap when the point ends, or drag to the moment.';
  // A file's own date is when it was saved here, so it says nothing against it.
  if (
    !isByOtherGame &&
    fit?.verdict === 'unlikely' &&
    fit.source === 'container'
  ) {
    return (
      <Alert>
        <AlertDescription>
          Filmed {stamp(fit.recStartMs)}, but this match was played{' '}
          {stamp(playedAtMs)}. Is it the right video?
        </AlertDescription>
        <VideoPicker
          variant="outline"
          size="lg"
          className="mt-2 justify-self-start"
          onFiles={onFiles}
        >
          Pick another
        </VideoPicker>
      </Alert>
    );
  }
  const where = () => {
    if (isRedo) return 'This is where you lined it up before.';
    if (step.start.kind === 'outside') {
      return `Going by the times, ${isMany ? unit.toLowerCase() : 'this match'} was played while the camera was off.`;
    }
    if (step.start.kind !== 'guess') {
      return 'This video doesn’t say when it was filmed.';
    }
    if (isByOtherGame) {
      return 'Worked out from the other games, so it should be close.';
    }
    const filmed = `Filmed ${stamp(fit?.recStartMs ?? 0)}.`;
    return fit?.verdict === 'partial'
      ? `${filmed} Going by the times, it covers ${percentOf(fit)} of this match.`
      : `${filmed} That fits this match, so it starts close to the right place.`;
  };
  return (
    <p className="text-sm text-muted-foreground">
      {where()} {how}
    </p>
  );
}
