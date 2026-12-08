import { RotateCwSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Desktop only: turn the court to match the scorer's seat, beside the net
 *  or behind a baseline. A phone or tablet is turned in the hand instead. */
export function TurnCourtButton({
  isFromBehind,
  onTurn,
  hasLabel = false,
  className,
}: {
  /** The court runs top to bottom now, as seen from behind a baseline. */
  isFromBehind: boolean;
  onTurn: () => void;
  /** Spell it out (the scoring controls); icon only on setup. */
  hasLabel?: boolean;
  className?: string;
}) {
  const action = isFromBehind ? 'View from the side' : 'View from behind';
  return (
    <Button
      type="button"
      variant="secondary"
      size={hasLabel ? 'lg' : 'icon-lg'}
      aria-label={action}
      title={action}
      className={cn(
        hasLabel ? 'h-14 gap-2.5 rounded-2xl px-5 text-[15px]' : 'size-11',
        className
      )}
      onClick={onTurn}
    >
      <RotateCwSquare className={cn(hasLabel && 'size-5')} />
      {hasLabel && 'Turn court'}
    </Button>
  );
}
