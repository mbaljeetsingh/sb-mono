// Dev-only gallery: every theme against a handful of sample matches, for
// eyeballing a theme change across all of them at once and for comparing the
// React port against the Vue themes. `?theme=<id>` renders one theme full-size,
// the way /m/[id]/overlay does.

import { getTheme, themesFor } from '@sb/themes-react';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { buttonVariants } from '@/components/ui/button';
import { SAMPLES, sampleById } from './samples';
import { ThemeFrame } from './theme-frame';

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
      <div className="grid grid-cols-[repeat(auto-fill,560px)] gap-6">
        {themesFor('overlay').map((entry) => (
          <figure key={entry.manifest.id} className="space-y-2">
            <ThemeFrame entry={entry} props={sample.props} width={CARD_W} />
            <figcaption className="flex items-baseline justify-between text-sm">
              <span className="font-medium">{entry.manifest.name}</span>
              <Link
                to="/dev/themes"
                search={{ sample: sample.id, theme: entry.manifest.id }}
                className={cn(buttonVariants({ variant: 'link', size: 'xs' }))}
              >
                Full size
              </Link>
            </figcaption>
          </figure>
        ))}
      </div>
    </main>
  );
}

type ThemeFullSizeProps = { sampleId: string; themeId: string };

/** One theme at its real size, filling the viewport like the live overlay. */
export function ThemeFullSize({ sampleId, themeId }: ThemeFullSizeProps) {
  const Theme = getTheme(themeId, 'overlay').component;
  return (
    <div className="fixed inset-0 overflow-hidden bg-[linear-gradient(135deg,#1f2937_0%,#0f172a_100%)] font-sans">
      <Theme {...sampleById(sampleId).props} />
    </div>
  );
}
