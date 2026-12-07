import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { History } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
} from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { rematchSourceQuery } from '@/data/match-create';
import { ThemePickerDialog } from '@/features/match/theme-picker-dialog';
import { useLayoutMode } from '@/hooks/use-layout-mode';
import { readStorage } from '@/hooks/use-local-storage';
import { useRecentPlayers } from '@/hooks/use-recent-players';
import { LAST_FORMAT_KEY, seedFormat } from '@/lib/new-match-format';
import { cn } from '@/lib/utils';
import { FormatRail } from './format-rail';
import { MoreOptions } from './more-options';
import {
  blankMatch,
  type NewMatchValues,
  newMatchSchema,
  rematchValues,
} from './new-match-form';
import { SetupCourt } from './setup-court';
import { doublesFor } from './setup-slots';
import { SportMenu } from './sport-menu';
import { StartButton } from './start-button';
import { useCreateMatch } from './use-create-match';
import { useSetFormat } from './use-set-format';
import { useSetupPlayers } from './use-setup-players';

// The screen fills the viewport under the app header, and above the floating
// tab bar on phones, so the court can size itself to what's left.
const SCREEN_HEIGHT =
  'h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-4.75rem-env(safe-area-inset-bottom))] md:h-[calc(100dvh-3.5rem-env(safe-area-inset-top)-0.5rem)]';

/**
 * /new as the Floor setup: the sport, the court to put players on, the
 * format beside it, then Start. The format comes back from the last match on
 * this browser; names never do (the picker offers them). `rematchId`
 * prefills everything from a previous match.
 */
export function NewMatchScreen({ rematchId }: { rematchId?: string }) {
  const [seed] = useState(() => {
    const blank = blankMatch(seedFormat(readStorage(LAST_FORMAT_KEY, null)));
    // Names on court decide singles or doubles; a fresh court has none.
    return { ...blank, isDoubles: doublesFor(blank.sport, blank.players) };
  });
  const rematch = useQuery({
    ...rematchSourceQuery(rematchId ?? ''),
    enabled: !!rematchId,
  });
  const prefill = useMemo(
    () => (rematch.data ? rematchValues(rematch.data) : undefined),
    [rematch.data]
  );
  const form = useForm<NewMatchValues>({
    resolver: zodResolver(newMatchSchema),
    defaultValues: seed,
    values: prefill,
  });
  const recent = useRecentPlayers();
  const createMatch = useCreateMatch(recent.remember);

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(createMatch)}>
        <SetupLayout recent={recent} />
      </form>
    </FormProvider>
  );
}

function SetupLayout({
  recent,
}: {
  recent: ReturnType<typeof useRecentPlayers>;
}) {
  const { control } = useFormContext<NewMatchValues>();
  const sport = useWatch({ control, name: 'sport' });
  const { mode, courtOrientation } = useLayoutMode();
  const { setFormat, setSport } = useSetFormat();
  const setup = useSetupPlayers(recent);
  const [isThemeOpen, setThemeOpen] = useState(false);
  const isCompact = mode === 'compact-portrait' || mode === 'compact-landscape';
  const isPortrait = courtOrientation === 'portrait';

  const bar = (
    <div className="flex shrink-0 items-center gap-2">
      <SportMenu value={sport} onChange={setSport} />
      <div className="flex-1" />
      <MoreOptions
        isCompact={isCompact}
        onOpenThemes={() => setThemeOpen(true)}
      />
      <Button
        variant="secondary"
        size="icon-lg"
        aria-label="Past matches"
        className="size-11"
        render={<Link to="/matches" />}
      >
        <History />
      </Button>
    </div>
  );
  const court = (
    <SetupCourt
      setup={setup}
      recent={recent}
      orientation={courtOrientation}
      isCompact={isCompact}
      className="flex-1"
    />
  );

  return (
    <>
      {isPortrait ? (
        <div
          className={cn(SCREEN_HEIGHT, 'flex flex-col gap-3 px-1.5 pt-3 pb-1')}
        >
          {bar}
          <div className="flex min-h-0 flex-1 gap-3">
            {court}
            <aside className="w-24 shrink-0 overflow-y-auto md:w-40">
              <FormatRail orientation="vertical" setFormat={setFormat} />
            </aside>
          </div>
          <StartButton />
        </div>
      ) : (
        <div className={cn(SCREEN_HEIGHT, 'flex gap-4 py-3 lg:gap-8')}>
          {court}
          <div
            className={cn(
              'flex shrink-0 flex-col gap-4',
              mode === 'compact-landscape' ? 'w-70' : 'w-72 lg:w-80'
            )}
          >
            {bar}
            <div className="min-h-0 flex-1 overflow-y-auto">
              <FormatRail orientation="horizontal" setFormat={setFormat} />
            </div>
            <StartButton />
          </div>
        </div>
      )}
      <ThemeDialog isOpen={isThemeOpen} onOpenChange={setThemeOpen} />
    </>
  );
}

function ThemeDialog({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { control, setValue } = useFormContext<NewMatchValues>();
  const [overlay, scoreboard] = useWatch({
    control,
    name: ['overlayTheme', 'scoreboardTheme'],
  });
  return (
    <ThemePickerDialog
      open={isOpen}
      onOpenChange={onOpenChange}
      value={{ overlay, scoreboard }}
      onPick={(surface, id) =>
        setValue(surface === 'overlay' ? 'overlayTheme' : 'scoreboardTheme', id)
      }
    />
  );
}
