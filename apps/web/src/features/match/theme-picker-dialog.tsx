import { getTheme, type ThemeEntry, themesFor } from '@sb/themes-react';
import { Check, ChevronRight, Palette } from 'lucide-react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { sampleById } from '@/features/theme-gallery/samples';
import { ThemeFrame } from '@/features/theme-gallery/theme-frame';
import { useElementSize } from '@/hooks/use-element-size';

const PREVIEW = sampleById('preview').props;

type ThemePickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The overlay theme id. */
  value: string;
  onPick: (id: string) => void;
};

/** Pick the OBS overlay's theme from live previews. A bottom sheet on
 *  phones. */
export function ThemePickerDialog({
  open,
  onOpenChange,
  value,
  onPick,
}: ThemePickerDialogProps) {
  return (
    // In the dialog the grid scrolls, not the dialog, so the title stays in
    // reach.
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Overlay theme"
      description="How the score looks over your stream in OBS. Applies to this match only."
      className="flex max-h-[88vh] flex-col gap-0 p-0 sm:max-w-3xl"
      headerClassName="shrink-0 px-6 pt-6 pb-3"
      bodyClassName="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6"
    >
      <ToggleGroup
        aria-label="Overlay theme"
        variant="outline"
        deselectable={false}
        value={[value]}
        onValueChange={(v: string[]) => v[0] && onPick(v[0])}
        className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {themesFor('overlay').map((entry) => (
          <ThemeOption
            key={entry.manifest.id}
            entry={entry}
            isSelected={value === entry.manifest.id}
          />
        ))}
      </ToggleGroup>
    </ResponsiveDialog>
  );
}

function ThemeOption({
  entry,
  isSelected,
}: {
  entry: ThemeEntry;
  isSelected: boolean;
}) {
  const { ref, width } = useElementSize<HTMLDivElement>();
  return (
    <ToggleGroupItem
      value={entry.manifest.id}
      className="h-auto w-full flex-col items-stretch gap-2 rounded-lg p-2 whitespace-normal"
    >
      <div ref={ref} className="aspect-video w-full">
        {width > 0 && (
          <ThemeFrame entry={entry} props={PREVIEW} width={width} />
        )}
      </div>
      <div className="flex items-center gap-2 px-1 pt-1 text-left">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">
            {entry.manifest.name}
          </div>
          <div className="line-clamp-2 text-xs font-normal text-muted-foreground">
            {entry.manifest.description}
          </div>
        </div>
        {isSelected && <Check className="size-5 text-primary" />}
      </div>
    </ToggleGroupItem>
  );
}

/** "Look & feel": the chosen overlay theme, opening the picker. */
export function LookAndFeelCard({
  value,
  onOpen,
}: {
  value: string;
  onOpen: () => void;
}) {
  return (
    <div>
      <div className="mb-2.5 text-[11px] font-semibold tracking-[0.06em] text-fg-subtle uppercase">
        Look &amp; feel
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-auto w-full gap-3 p-3 text-left whitespace-normal"
        onClick={onOpen}
      >
        <Palette className="text-fg-subtle" />
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-wide text-fg-subtle uppercase">
            Theme
          </span>
          <span className="block truncate text-sm font-semibold">
            {getTheme(value, 'overlay').manifest.name}
          </span>
        </span>
        <ChevronRight className="text-fg-subtle" />
      </Button>
    </div>
  );
}
