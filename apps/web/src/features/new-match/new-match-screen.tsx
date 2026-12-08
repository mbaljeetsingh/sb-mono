import { LAST_FORMAT_KEY, seedFormat } from '@sb/sync';
import { courtLayout, doublesFor } from '@sb/court';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { History, Menu } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
} from 'react-hook-form';
import { AppHeader } from '@/components/app-header';
import { MobileMoreSheet } from '@/components/mobile-more-sheet';
import { Button } from '@/components/ui/button';
import { rematchSourceQuery } from '@/data/match-create';
import { ThemePickerDialog } from '@/features/match/theme-picker-dialog';
import { useLayoutMode } from '@/hooks/use-layout-mode';
import { readStorage } from '@/hooks/use-local-storage';
import { useRecentPlayers } from '@/hooks/use-recent-players';
import { cn } from '@/lib/utils';
import {
  ChangeEndsButton,
  ChangeEndsKeyButton,
} from '@/features/control/context-actions';
import { useScoringKeys } from '@/features/control/use-scoring-keys';
import { TurnCourtButton } from '@/features/court/turn-court-button';
import { ContinueLink } from './continue-link';
import { FormatRail } from './format-rail';
import { MoreOptions } from './more-options';
import {
  blankMatch,
  type NewMatchValues,
  newMatchSchema,
  rematchValues,
} from './new-match-form';
import { SetupCourt } from './setup-court';
import { SportMenu } from './sport-menu';
import { StartButton } from './start-button';
import { useCreateMatch } from './use-create-match';
import { useSetFormat } from './use-set-format';
import { useSetupPlayers } from './use-setup-players';

// Phones give the court the whole screen: no app header or tab bar, a Menu
// button instead. Tablets and desktops keep the app header above it. The
// header is a sibling, never a wrapper, so turning the phone doesn't remount
// the form and lose the names on court.
const SCREEN = {
  compact: 'h-dvh pt-safe pb-safe-or-2 px-safe-or-3',
  wide: 'mx-auto h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] max-w-6xl px-safe-or-6',
};

/**
 * / (home) as the Floor setup: the sport, the court to put players on, the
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
  const { mode, screenOrientation, courtOrientation, turnCourt } =
    useLayoutMode();
  const { setFormat, setSport } = useSetFormat();
  const setup = useSetupPlayers(recent);
  const [isThemeOpen, setThemeOpen] = useState(false);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const isCompact = mode === 'compact-portrait' || mode === 'compact-landscape';
  const screen = isCompact ? SCREEN.compact : SCREEN.wide;
  const isShort = mode === 'compact-landscape';
  // E changes ends here too, as on the match; not while naming a player.
  useScoringKeys(mode === 'desktop' && setup.canChangeEnds && !setup.editing, {
    e: setup.changeEnds,
  });
  // The screen picks the arrangement; the court inside it may be turned.
  const isPortrait = screenOrientation === 'portrait';

  const bar = (
    <div className="flex shrink-0 items-center gap-2">
      <SportMenu value={sport} onChange={setSport} />
      <div className="flex-1" />
      {turnCourt && (
        <TurnCourtButton
          isFromBehind={courtOrientation === 'portrait'}
          onTurn={turnCourt}
        />
      )}
      <MoreOptions
        isCompact={isCompact}
        onOpenThemes={() => setThemeOpen(true)}
      />
      {/* Wider screens have History in the app header. */}
      {isCompact && (
        <Button
          variant="secondary"
          size="icon-lg"
          aria-label="History"
          className="size-11"
          render={<Link to="/" search={{ history: 1 }} />}
        >
          <History />
        </Button>
      )}
      {isCompact && (
        <Button
          variant="secondary"
          size="icon-lg"
          aria-label="Menu"
          aria-haspopup="dialog"
          className="size-11"
          onClick={() => setMenuOpen(true)}
        >
          <Menu />
        </Button>
      )}
    </div>
  );
  // Change ends sits right under the court, as it does on the match: the
  // court's box takes the drawing's shape, so the button meets its edge.
  const { view } = courtLayout(sport, setup.isDoubles, courtOrientation);
  const court = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col justify-center gap-3">
      <div
        className="min-h-0 w-full shrink"
        style={{ aspectRatio: `${view.w} / ${view.h}` }}
      >
        <SetupCourt
          setup={setup}
          recent={recent}
          orientation={courtOrientation}
          isCompact={isCompact}
          className="size-full"
        />
      </div>
      {/* Right-aligned as on the match, and its row is always kept, so the
          court doesn't move when the first name brings it in. */}
      {mode === 'desktop' ? (
        <ChangeEndsKeyButton
          onClick={setup.changeEnds}
          className={cn(
            'shrink-0 self-end',
            !setup.canChangeEnds && 'invisible'
          )}
        />
      ) : (
        <ChangeEndsButton
          onClick={setup.changeEnds}
          className={cn(
            'shrink-0 self-end px-4',
            !setup.canChangeEnds && 'invisible'
          )}
        />
      )}
    </div>
  );

  return (
    <>
      {!isCompact && <AppHeader />}
      {isPortrait ? (
        <div className={cn(screen, 'flex flex-col gap-3 pt-3')}>
          {bar}
          <ContinueLink />
          <div className="flex min-h-0 flex-1 gap-3">
            {court}
            <aside className="w-24 shrink-0 overflow-y-auto md:w-40">
              <FormatRail orientation="vertical" setFormat={setFormat} />
            </aside>
          </div>
          <StartButton />
        </div>
      ) : (
        <div className={cn(screen, 'flex gap-4 py-3 lg:gap-8')}>
          {court}
          {/* A phone on its side keeps Start at the bottom, under the thumb;
              wider screens keep it with the format, beside the court. */}
          <div
            className={cn(
              'flex shrink-0 flex-col gap-4',
              isShort
                ? 'w-80'
                : 'max-h-full w-72 self-center overflow-y-auto lg:w-80'
            )}
          >
            {bar}
            <ContinueLink />
            <div className={cn(isShort && 'min-h-0 flex-1 overflow-y-auto')}>
              <FormatRail orientation="horizontal" setFormat={setFormat} />
            </div>
            <StartButton />
          </div>
        </div>
      )}
      <ThemeDialog isOpen={isThemeOpen} onOpenChange={setThemeOpen} />
      {isCompact && (
        <MobileMoreSheet isOpen={isMenuOpen} onOpenChange={setMenuOpen} />
      )}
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
