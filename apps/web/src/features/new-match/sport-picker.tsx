import { SportIcon } from '@sb/themes-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SPORTS, type SportId } from '@/lib/sports';

// Each sport's accent (the --court-* mats are too dark for a foreground), so
// a sport keeps one colour everywhere it appears.
const TINT: Record<SportId, string> = {
  badminton: 'text-court-badminton-accent',
  'table-tennis': 'text-court-tabletennis-accent',
  tennis: 'text-court-tennis-accent',
  pickleball: 'text-court-pickleball-accent',
  padel: 'text-court-padel-accent',
  squash: 'text-court-squash-accent',
};

const SPORT_OPTIONS = SPORTS.filter((s) => s.enabled);

/** Every sport at once as compact tiles: sport is the first decision on /new. */
export function SportPicker({
  value,
  onChange,
}: {
  value: SportId;
  onChange: (sport: SportId) => void;
}) {
  return (
    <ToggleGroup
      aria-label="Sport"
      variant="outline"
      deselectable={false}
      value={[value]}
      onValueChange={(v: string[]) => v[0] && onChange(v[0] as SportId)}
      className="grid w-full grid-cols-3"
    >
      {SPORT_OPTIONS.map((s) => (
        <ToggleGroupItem
          key={s.id}
          value={s.id}
          className="h-auto min-h-16 flex-col items-start justify-center gap-1.5 px-3 py-2.5 text-left whitespace-normal"
        >
          <SportIcon sport={s.id} className={`size-6 ${TINT[s.id]}`} />
          <span className="text-[13px] leading-tight font-semibold">
            {s.label}
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
