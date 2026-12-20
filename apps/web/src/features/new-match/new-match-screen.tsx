import { LAST_FORMAT_KEY, NO_PLAYERS, seedFormat } from '@sb/sync';
import { courtLayout } from '@sb/court';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, onlineManager } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Loader2, Menu } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
} from 'react-hook-form';
import { AppHeader } from '@/components/app-header';
import { MobileMoreSheet } from '@/components/mobile-more-sheet';
import { MobileTabBar } from '@/components/mobile-tab-bar';
import { Button } from '@/components/ui/button';
import {
  type Club,
  type ClubLatestMatch,
  clubMatchesQuery,
  clubLatestMatchQuery,
  clubQuery,
  clubsIRunQuery,
} from '@/data/clubs';
import { rematchSourceQuery } from '@/data/match-create';
import { useAuthStore } from '@/stores/auth';
import { pickerPlayers } from '@/lib/club-players';
import { ThemePickerDialog } from '@/features/match/theme-picker-dialog';
import { useLayoutMode } from '@/hooks/use-layout-mode';
import { useMediaQuery } from '@/hooks/use-media-query';
import { readStorage, writeStorage } from '@/hooks/use-local-storage';
import { prefKeys, type RecentPlayers, useRecentPlayers } from '@sb/app';
import { cn } from '@/lib/utils';
import { useScoringKeys } from '@/features/control/use-scoring-keys';
import { CourtTools, CourtToolsRow } from '@/features/control/court-tools';
import { useAddClubPlayer } from '@/features/clubs/use-add-club-player';
import { isClearedFor, markClubCleared } from '@/features/clubs/club-cleared';
import { ClubMenu } from './club-menu';
import { ContinueLink } from './continue-link';
import { BalanceTeamsButton } from './balance-teams-button';
import { hasNumericPresets } from './format-choices';
import { FormatRail } from './format-rail';
import { MoreOptions } from './more-options';
import { OpenLinkButton } from './open-link-button';
import { PhoneCourtTools } from './phone-court-tools';
import {
  blankMatch,
  clubValues,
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

// Setup is the Home tab. Below md the tab bar is the way around: a phone
// upright gives the court the screen above it, with no app header, and a
// small tablet keeps the header (no links at that width) too. From md up the
// header's links are. A screen on its side is too short to spare the tab
// bar, so it has a Menu instead. The header and tab bar are
// siblings, never wrappers, so turning the phone doesn't remount the form and
// lose the names on court. The bottom padding clears the tab bar (h-14 and
// its gap) with room to spare, so a tap meant for Start never lands on a tab.
const TAB_BAR_CLEARANCE = 'pb-[calc(5rem+env(safe-area-inset-bottom))]';
const SCREEN = {
  compact: 'h-dvh pt-safe px-safe-or-3',
  wide: 'mx-auto h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] max-w-6xl px-safe-or-6',
};

/**
 * / (home) as the Floor setup: the sport, the court to put players on, the
 * format beside it, then Start. The format comes back from the last match on
 * this browser; names never do (the picker offers them). `rematchId`
 * prefills everything from a previous match; `clubId` (one of your clubs)
 * starts from the club's format and offers its names.
 */
export function NewMatchScreen({
  rematchId,
  clubId,
}: {
  rematchId?: string;
  clubId?: string;
}) {
  const [seed] = useState(() =>
    blankMatch(seedFormat(readStorage(LAST_FORMAT_KEY, null)))
  );
  const rematch = useQuery({
    ...rematchSourceQuery(rematchId ?? ''),
    enabled: !!rematchId,
  });
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const authStatus = useAuthStore((state) => state.status);
  // A rematch of a club match stays in the club.
  const sourceClubId = clubId ?? rematch.data?.club_id ?? undefined;
  const clubRow = useQuery({
    ...clubQuery(sourceClubId ?? ''),
    enabled: !!sourceClubId,
  });
  // Only the club's owner and its admins add matches to it; anyone else
  // gets plain setup.
  const isClubOwner = !!clubRow.data && clubRow.data.owner_id === userId;
  const runs = useQuery({
    ...clubsIRunQuery(userId ?? ''),
    enabled: !!userId && !!clubRow.data && !isClubOwner,
  });
  const isClubRunner =
    isClubOwner ||
    (!!clubRow.data && !!runs.data?.some((c) => c.id === clubRow.data?.id));
  const club = isClubRunner ? clubRow.data : null;
  // Setup opened in your club (Score live) stays in it when Home or History
  // drops the query; a club deleted since is forgotten, not fetched on every
  // visit. Only once it has loaded: a club you don't own isn't remembered.
  const hasClubLoaded = clubRow.isSuccess;
  useEffect(() => {
    if (!clubId || !hasClubLoaded) return;
    if (club?.id === clubId) writeStorage(prefKeys.lastClub, clubId);
    else if (clubRow.data === null) {
      if (readStorage<unknown>(prefKeys.lastClub, null) === clubId) {
        writeStorage(prefKeys.lastClub, null);
      }
    }
  }, [clubId, hasClubLoaded, club?.id, clubRow.data]);
  // Setup in your club starts with the latest players there, taken once
  // per club when it has loaded: a refetch finding a newer match (another
  // court's) would otherwise reset the names already placed.
  const latest = useQuery({
    ...clubLatestMatchQuery(club?.id ?? ''),
    enabled: !!club && !rematchId,
  });
  const [latestSeed, setLatestSeed] = useState<{
    clubId: string;
    latest: ClubLatestMatch | null;
    /** Its players were cleared here: taken with the seed, once, so a club
     *  change later doesn't reset the names placed since. */
    isCleared: boolean;
  } | null>(null);
  if (
    club &&
    latest.fetchStatus !== 'fetching' &&
    latestSeed?.clubId !== club.id
  ) {
    const seedLatest = latest.data ?? null;
    setLatestSeed({
      clubId: club.id,
      latest: seedLatest,
      isCleared: !!seedLatest && isClearedFor(club.id, seedLatest.id),
    });
  }
  const seeded = club && latestSeed?.clubId === club.id ? latestSeed : null;
  const clubLatest = seeded?.latest ?? null;
  const isLatestCleared = seeded?.isCleared ?? false;
  const prefill = useMemo(
    () =>
      club
        ? rematch.data
          ? // In a club, a rematch is the next game: one game, as setup there.
            clubValues(club, rematch.data)
          : isLatestCleared
            ? // Cleared here (court or Add result): its format, no one on
              // court.
              { ...clubValues(club, clubLatest), players: { ...NO_PLAYERS } }
            : clubValues(club, clubLatest)
        : rematch.data
          ? rematchValues(rematch.data, null)
          : undefined,
    [rematch.data, club, clubLatest, isLatestCleared]
  );
  const form = useForm<NewMatchValues>({
    resolver: zodResolver(newMatchSchema),
    defaultValues: seed,
    values: prefill,
  });
  const recent = useRecentPlayers();
  const createMatch = useCreateMatch(recent.remember, club);

  // Wait for the club (a rematch's too) before showing the court: its format
  // arriving later would reset names already placed. Offline, or when it
  // can't load, setup goes on without it.
  const isClubLoading =
    !!sourceClubId &&
    ((clubRow.isPending && clubRow.fetchStatus === 'fetching') ||
      (runs.isPending && runs.fetchStatus === 'fetching') ||
      (!!club && latestSeed?.clubId !== club.id) ||
      (onlineManager.isOnline() && authStatus === 'loading'));
  if (isClubLoading) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(createMatch)}>
        <SetupLayout
          recent={recent}
          club={club}
          clubLatestId={clubLatest?.id}
        />
      </form>
    </FormProvider>
  );
}

function SetupLayout({
  recent,
  club,
  clubLatestId,
}: {
  recent: RecentPlayers;
  club: Club | null;
  /** The club's latest match, whose players setup started with. */
  clubLatestId: string | undefined;
}) {
  const { control } = useFormContext<NewMatchValues>();
  const sport = useWatch({ control, name: 'sport' });
  const { mode, screenOrientation, courtOrientation, turnCourt } =
    useLayoutMode();
  const { setFormat, setSport } = useSetFormat();
  const navigate = useNavigate();
  // Remembered here, so the next setup starts in the same club (or none).
  const pickClub = (clubId: string | null) => {
    writeStorage(prefKeys.lastClub, clubId);
    void navigate({
      to: '/new',
      search: clubId ? { club: clubId } : {},
      replace: true,
    });
  };
  const setup = useSetupPlayers(recent);
  const addClubPlayer = useAddClubPlayer(club);
  // The club's matches order its names: whoever played last first. Cached
  // from the club page; until they load (or offline), A to Z.
  const clubMatches = useQuery({
    ...clubMatchesQuery(club?.id ?? ''),
    enabled: !!club,
  });
  const [isThemeOpen, setThemeOpen] = useState(false);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const isCompact = mode === 'compact-portrait' || mode === 'compact-landscape';
  const isShort = mode === 'compact-landscape';
  // Below md (the header has no links) the tab bar, on a screen held
  // upright; one on its side is too short to spare it, so a Menu instead.
  const isNarrow = useMediaQuery('(max-width: 767px)');
  const hasTabBar = isNarrow && screenOrientation === 'portrait';
  const hasMenu = !hasTabBar && (isCompact || isNarrow);
  const screen = isCompact ? SCREEN.compact : SCREEN.wide;
  // Last in each layout's classes, so its own py-3 can't drop it (cn merges).
  const bottom = hasTabBar
    ? TAB_BAR_CLEARANCE
    : isCompact
      ? 'pb-safe-or-2'
      : undefined;
  // E changes ends here too, as on the match; not while naming a player.
  const canChangeEnds = setup.hasNames && setup.hasEnds;
  useScoringKeys(mode === 'desktop' && canChangeEnds && !setup.editing, {
    e: setup.changeEnds,
  });
  // The screen picks the arrangement; the court inside it may be turned.
  const isPortrait = screenOrientation === 'portrait';

  const bar = (
    <div className="flex shrink-0 items-center gap-2">
      {' '}
      {/* This match on the left (sport, details); the app on the right. */}
      <SportMenu value={sport} onChange={setSport} />
      <MoreOptions
        isCompact={isCompact}
        onOpenThemes={() => setThemeOpen(true)}
      />
      <div className="flex-1" />
      <OpenLinkButton />
      {hasMenu && (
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
  const clearCourt = () => {
    setup.clearAll();
    // Add result starts empty too.
    if (club) markClubCleared(club.id, clubLatestId);
  };
  // The match's court tools, in the same place: the row just above Start
  // (under the court where Start sits beside it). Shown from the start,
  // disabled until a player is on court, so the court never moves.
  const tools = (
    <CourtToolsRow>
      <CourtTools
        onChangeEnds={setup.hasEnds ? setup.changeEnds : undefined}
        onSwitchServer={setup.switchServer}
        onClear={clearCourt}
        isDisabled={!setup.hasNames}
        turn={
          turnCourt
            ? {
                isFromBehind: courtOrientation === 'portrait',
                onTurn: turnCourt,
              }
            : undefined
        }
        hasKeys={mode === 'desktop'}
      />
      {club && setup.isDoubles && <BalanceTeamsButton club={club} />}
    </CourtToolsRow>
  );
  const { view } = courtLayout(sport, setup.isDoubles, courtOrientation);
  const court = (
    <SetupCourt
      setup={setup}
      recent={recent}
      clubNames={
        club
          ? pickerPlayers(club.players, clubMatches.data ?? []).map(
              (player) => player.name
            )
          : null
      }
      onNewClubName={addClubPlayer}
      orientation={courtOrientation}
      isCompact={isCompact}
      hasFloor={hasTabBar}
      className="size-full"
    />
  );

  return (
    <>
      {!isCompact && <AppHeader />}
      {isPortrait ? (
        <div className={cn(screen, 'flex flex-col gap-3 pt-3', bottom)}>
          {bar}
          <ClubMenu club={club} onPick={pickClub} />
          <ContinueLink />
          <div className="flex min-h-0 flex-1 gap-3">
            {/* Top, level with the rail: a tall screen leaves its spare
                height above Start, not split around the court. */}
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {/* A phone's court fills the column on its floor; elsewhere
                  the box takes the drawing's shape. */}
              <div
                className={cn(
                  'min-h-0 w-full',
                  hasTabBar ? 'flex-1' : 'shrink'
                )}
                style={
                  hasTabBar
                    ? undefined
                    : { aspectRatio: `${view.w} / ${view.h}` }
                }
              >
                {court}
              </div>
            </div>
            {/* Narrower on a phone where the points are numbers, so the
                court gets the width; words ("Star point") keep the room. */}
            <aside
              className={cn(
                'shrink-0 overflow-y-auto md:w-40',
                hasNumericPresets(sport) ? 'w-17' : 'w-24'
              )}
            >
              <FormatRail
                orientation="vertical"
                setFormat={setFormat}
                setDoubles={setup.setDoubles}
              />
            </aside>
          </div>
          {hasTabBar ? (
            <PhoneCourtTools
              onChangeEnds={setup.hasEnds ? setup.changeEnds : undefined}
              onSwitchServer={setup.switchServer}
              onClear={clearCourt}
              club={club}
              isDoubles={setup.isDoubles}
              isDisabled={!setup.hasNames}
            />
          ) : (
            tools
          )}
          <StartButton />
        </div>
      ) : (
        <div className={cn(screen, 'flex gap-4 py-3 lg:gap-8', bottom)}>
          {/* The court's box takes the drawing's shape, so the tools row
              meets its edge. */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col justify-center gap-3">
            <div
              className="min-h-0 w-full shrink"
              style={{ aspectRatio: `${view.w} / ${view.h}` }}
            >
              {court}
            </div>
            {tools}
          </div>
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
            <ClubMenu club={club} onPick={pickClub} />
            <ContinueLink />
            <div className={cn(isShort && 'min-h-0 flex-1 overflow-y-auto')}>
              <FormatRail
                orientation="horizontal"
                setFormat={setFormat}
                setDoubles={setup.setDoubles}
              />
            </div>
            <StartButton />
          </div>
        </div>
      )}
      <ThemeDialog isOpen={isThemeOpen} onOpenChange={setThemeOpen} />
      {hasTabBar && <MobileTabBar />}
      {hasMenu && (
        <MobileMoreSheet
          isOpen={isMenuOpen}
          onOpenChange={setMenuOpen}
          hasPlaces
        />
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
  const overlay = useWatch({ control, name: 'overlayTheme' });
  return (
    <ThemePickerDialog
      open={isOpen}
      onOpenChange={onOpenChange}
      value={overlay}
      onPick={(id) => setValue('overlayTheme', id)}
    />
  );
}
