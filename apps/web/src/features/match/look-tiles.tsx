import { type ThemeSurface, themesFor } from '@sb/themes-react';
import { Check } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/** The looks for one surface as a row of pills; tap one to use it. The
 *  picker behind "All looks" shows them large, with live previews. */
export function LookTiles({
  surface,
  value,
  onPick,
}: {
  surface: ThemeSurface;
  value: string;
  onPick: (id: string) => void;
}) {
  return (
    <ToggleGroup
      aria-label={surface === 'overlay' ? 'Overlay look' : 'TV look'}
      variant="outline"
      deselectable={false}
      value={[value]}
      onValueChange={(v: string[]) => v[0] && onPick(v[0])}
      className="-mx-1 flex w-[calc(100%+0.5rem)] justify-start gap-2 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]"
    >
      {themesFor(surface).map((entry) => (
        <ToggleGroupItem
          key={entry.manifest.id}
          value={entry.manifest.id}
          className="h-11 shrink-0 gap-1.5 rounded-full px-4 text-[15px]"
        >
          {entry.manifest.id === value && <Check aria-hidden="true" />}
          {entry.manifest.name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
