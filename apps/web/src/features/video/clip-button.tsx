import { Check, Scissors } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Says so itself: a toast isn't seen over the full screen. */
export function ClipButton({
  className,
  disabled,
  onClip,
}: {
  className: string;
  disabled: boolean;
  onClip: () => void;
}) {
  const [isAdded, setIsAdded] = useState(false);
  useEffect(() => {
    if (!isAdded) return;
    const timer = window.setTimeout(() => setIsAdded(false), 1500);
    return () => window.clearTimeout(timer);
  }, [isAdded]);
  return (
    <Button
      variant="ghost"
      className={cn('h-11 min-w-11 px-3', className)}
      title="Clip this"
      disabled={disabled}
      onClick={() => {
        onClip();
        setIsAdded(true);
      }}
    >
      {isAdded ? <Check /> : <Scissors />}
      <span className="sr-only @3xl:not-sr-only">
        {isAdded ? 'Added' : 'Clip this'}
      </span>
    </Button>
  );
}
