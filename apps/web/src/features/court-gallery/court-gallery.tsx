import { Court } from '@/features/court/court';
import { openingSeat } from '@/features/court/court-seat';
import { useLayoutMode } from '@/hooks/use-layout-mode';
import {
  courtOrientationFor,
  type LayoutMode,
  layoutModeFor,
} from '@/lib/layout-mode';
import {
  isDoublesOnly,
  isSinglesOnly,
  SPORTS,
  type SportId,
} from '@/lib/sports';
import { cn } from '@/lib/utils';
import { courtSample } from './court-samples';
import type { CourtSearch } from './court-search';
import { type FrameScene, GalleryFrame } from './gallery-frame';
import { GalleryOptions } from './gallery-options';

// Dev-only gallery of the Floor court: the README's frame sizes in dark and
// light, and every sport at a glance. `?frame=<layout>` shows one frame at
// the viewport's own size, which is what the screenshots use.

const FRAMES: {
  label: string;
  width: number;
  height: number;
  isFinePointer: boolean;
}[] = [
  { label: 'Android 360 × 780', width: 360, height: 780, isFinePointer: false },
  {
    label: 'iPhone SE 375 × 667',
    width: 375,
    height: 667,
    isFinePointer: false,
  },
  {
    label: 'iPhone landscape 874 × 402',
    width: 874,
    height: 402,
    isFinePointer: false,
  },
  { label: 'iPad 1180 × 820', width: 1180, height: 820, isFinePointer: false },
  {
    label: 'Browser 1440 × 820',
    width: 1440,
    height: 820,
    isFinePointer: true,
  },
];

const SCHEMES = ['dark', 'light'] as const;

const doublesFor = (sport: SportId, wanted: boolean) =>
  isDoublesOnly(sport) ? true : isSinglesOnly(sport) ? false : wanted;

const sceneOf = (search: CourtSearch): FrameScene => ({
  sport: search.sport,
  isDoubles: doublesFor(search.sport, search.doubles),
  mode: search.mode,
  moment: search.moment,
  isSwapped: search.swapped,
});

export function CourtGallery({ search }: { search: CourtSearch }) {
  if (search.frame) return <SingleFrame search={search} />;
  const scene = sceneOf(search);
  return (
    <main className="min-h-svh space-y-10 p-6">
      <header className="space-y-3">
        <h1 className="text-xl font-semibold">Floor court</h1>
        <GalleryOptions search={search} />
      </header>
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Layouts</h2>
        {FRAMES.map((frame) => {
          const layoutMode = layoutModeFor(frame);
          return (
            <figure key={frame.label} className="space-y-2">
              <figcaption className="text-sm text-muted-foreground">
                {frame.label}: {layoutMode}
              </figcaption>
              <div className="flex gap-6 overflow-x-auto pb-2">
                {SCHEMES.map((scheme) => (
                  <GalleryFrame
                    key={scheme}
                    scene={scene}
                    layoutMode={layoutMode}
                    orientation={courtOrientationFor(layoutMode, frame)}
                    scheme={scheme}
                    size={frame}
                  />
                ))}
              </div>
            </figure>
          );
        })}
      </section>
      <SportsMatrix search={search} />
    </main>
  );
}

function SingleFrame({ search }: { search: CourtSearch }) {
  const auto = useLayoutMode();
  const forced = search.frame === 'auto' ? null : (search.frame as LayoutMode);
  const layoutMode = forced ?? auto.mode;
  const orientation = forced
    ? courtOrientationFor(forced, {
        width: window.innerWidth,
        height: window.innerHeight,
      })
    : auto.courtOrientation;
  return (
    <GalleryFrame
      scene={sceneOf(search)}
      layoutMode={layoutMode}
      orientation={orientation}
      scheme={search.scheme ?? 'dark'}
    />
  );
}

/** Every sport, singles and doubles where the sport has both, upright and
 *  turned, in both colour schemes. */
function SportsMatrix({ search }: { search: CourtSearch }) {
  const variants = SPORTS.flatMap(({ id }) =>
    [false, true]
      .filter((d) => doublesFor(id, d) === d)
      .map((isDoubles) => ({ sport: id, isDoubles }))
  );
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Sports</h2>
      {SCHEMES.map((scheme) => (
        <div
          key={scheme}
          className={cn(
            scheme,
            'flex flex-wrap gap-4 rounded-xl bg-background p-4'
          )}
        >
          {variants.map(({ sport, isDoubles }) => (
            <SportTile
              key={`${sport}-${isDoubles}`}
              search={search}
              sport={sport}
              isDoubles={isDoubles}
            />
          ))}
        </div>
      ))}
    </section>
  );
}

function SportTile({
  search,
  sport,
  isDoubles,
}: {
  search: CourtSearch;
  sport: SportId;
  isDoubles: boolean;
}) {
  const sample = courtSample(sport, isDoubles, search.moment);
  const isSetup = search.mode === 'setup';
  const props = {
    sport,
    isDoubles,
    nearSide: search.swapped ? ('B' as const) : ('A' as const),
    mode: search.mode,
    seat: isSetup ? openingSeat('A') : sample.state,
    names: sample.names,
    scores: isSetup ? undefined : sample.scores,
  };
  return (
    <figure className="space-y-1 text-foreground">
      <div className="flex gap-2">
        <div className="h-80 w-44">
          <Court {...props} orientation="portrait" />
        </div>
        <div className="h-44 w-80 self-center">
          <Court {...props} orientation="landscape" />
        </div>
      </div>
      <figcaption className="text-sm text-muted-foreground">
        {SPORTS.find((s) => s.id === sport)?.label},{' '}
        {isDoubles ? 'doubles' : 'singles'}
      </figcaption>
    </figure>
  );
}
