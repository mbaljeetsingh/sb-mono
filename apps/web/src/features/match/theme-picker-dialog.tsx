import {
  getTheme,
  type ThemeEntry,
  type ThemeSurface,
  themesFor,
} from '@sb/themes-react';
import type { ThemeChoice } from '@sb/sync';
import { Check, ChevronRight, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { sampleById } from '@/features/theme-gallery/samples';
import { ThemeFrame } from '@/features/theme-gallery/theme-frame';
import { useElementSize } from '@/hooks/use-element-size';

const SURFACES = [
  { surface: 'overlay', label: 'Overlay (OBS)' },
  { surface: 'scoreboard', label: 'Scoreboard (TV)' },
] as const satisfies { surface: ThemeSurface; label: string }[];

const PREVIEW = sampleById('preview').props;

type ThemePickerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: ThemeChoice;
  onPick: (surface: ThemeSurface, id: string) => void;
};

/** Pick the overlay and scoreboard themes from live previews. */
export function ThemePickerDialog({
  open,
  onOpenChange,
  value,
  onPick,
}: ThemePickerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      {/* The grid scrolls, not the dialog, so the tabs stay in reach. */}
      <DialogContent className="flex max-h-[88vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 px-6 pt-6 pb-3">
          <DialogTitle>Themes</DialogTitle>
          <DialogDescription>
            Pick how the overlay (OBS) and venue scoreboard look. Applies to
            this match only.
          </DialogDescription>
        </DialogHeader>
        <Tabs
          defaultValue="overlay"
          className="flex min-h-0 flex-1 flex-col px-6 pb-6"
        >
          <TabsList className="grid w-full shrink-0 grid-cols-2">
            {SURFACES.map(({ surface, label }) => (
              <TabsTrigger key={surface} value={surface}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          {SURFACES.map(({ surface, label }) => (
            <TabsContent
              key={surface}
              value={surface}
              className="mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain"
            >
              <ToggleGroup
                aria-label={`${label} theme`}
                variant="outline"
                deselectable={false}
                value={[value[surface]]}
                onValueChange={(v: string[]) => v[0] && onPick(surface, v[0])}
                className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2"
              >
                {themesFor(surface).map((entry) => (
                  <ThemeOption
                    key={entry.manifest.id}
                    entry={entry}
                    isSelected={value[surface] === entry.manifest.id}
                  />
                ))}
              </ToggleGroup>
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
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

/** "Look & feel": the chosen themes, opening the picker. */
export function LookAndFeelCard({
  value,
  onOpen,
}: {
  value: ThemeChoice;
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
            {getTheme(value.overlay, 'overlay').manifest.name}
          </span>
          <span className="block truncate text-[10px] font-normal text-fg-subtle">
            Scoreboard: {getTheme(value.scoreboard, 'scoreboard').manifest.name}
          </span>
        </span>
        <ChevronRight className="text-fg-subtle" />
      </Button>
    </div>
  );
}
