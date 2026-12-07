// Dev-only gallery: every theme against a handful of sample matches, for
// eyeballing a theme change across all of them at once and for comparing the
// React port against the Vue themes. `?theme=<id>` renders one theme full-size,
// the way /m/[id]/overlay and /m/[id]/scoreboard do.

import {
  getTheme,
  type ThemeSurface,
  themes,
  themesFor,
} from '@sb/themes-react';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { buttonVariants } from '@/components/ui/button';
import { SAMPLES, sampleById } from './samples';
import { ThemeFrame } from './theme-frame';

const SURFACES: { surface: ThemeSurface; title: string }[] = [
  { surface: 'overlay', title: 'Overlay' },
  { surface: 'scoreboard', title: 'Scoreboard' },
];

const CARD_W = 560;

type ThemeGalleryProps = { sampleId: string };

export function ThemeGallery({ sampleId }: ThemeGalleryProps) {
  const sample = sampleById(sampleId);
  return (
    <main className="min-h-svh space-y-8 p-6">
      <header className="space-y-3">
        <h1 className="text-xl font-semibold">Theme gallery</h1>
        <nav className="flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <Link
              key={s.id}
              to="/dev/themes"
              search={{ sample: s.id }}
              className={buttonVariants({
                variant: s.id === sample.id ? 'default' : 'outline',
                size: 'sm',
              })}
            >
              {s.label}
            </Link>
          ))}
        </nav>
      </header>
      {SURFACES.map(({ surface, title }) => (
        <section key={surface} className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground uppercase">
            {title}
          </h2>
          <div className="grid grid-cols-[repeat(auto-fill,560px)] gap-6">
            {themesFor(surface).map((entry) => (
              <figure key={entry.manifest.id} className="space-y-2">
                <ThemeFrame entry={entry} props={sample.props} width={CARD_W} />
                <figcaption className="flex items-baseline justify-between text-sm">
                  <span className="font-medium">{entry.manifest.name}</span>
                  <Link
                    to="/dev/themes"
                    search={{
                      sample: sample.id,
                      theme: entry.manifest.id,
                      surface,
                    }}
                    className={cn(
                      buttonVariants({ variant: 'link', size: 'xs' })
                    )}
                  >
                    Full size
                  </Link>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

type ThemeFullSizeProps = {
  sampleId: string;
  themeId: string;
  /** For a theme on both surfaces; defaults to the first it supports. */
  surface?: ThemeSurface;
};

/** One theme at its real size, filling the viewport like the live surfaces. */
export function ThemeFullSize({
  sampleId,
  themeId,
  surface: wanted,
}: ThemeFullSizeProps) {
  const supports = themes[themeId]?.manifest.supports ?? [];
  const surface =
    wanted && supports.includes(wanted) ? wanted : (supports[0] ?? 'overlay');
  const Theme = getTheme(themeId, surface).component;
  return (
    <div
      className={cn(
        'fixed inset-0 overflow-hidden font-sans',
        surface === 'overlay'
          ? 'bg-[linear-gradient(135deg,#1f2937_0%,#0f172a_100%)]'
          : 'bg-black'
      )}
    >
      <Theme {...sampleById(sampleId).props} />
    </div>
  );
}
