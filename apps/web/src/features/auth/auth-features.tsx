import {
  type LucideIcon,
  Palette,
  Share2,
  Smartphone,
  Trophy,
  Tv,
  Wifi,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppLogo } from '@/components/app-logo';
import { cn } from '@/lib/utils';

const FEATURES: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Trophy,
    title: 'Score badminton like a pro',
    description:
      'BWF rules built-in: 21pt / 15pt, deuce, cap-30, interval-11, server court — every nuance, no guesswork.',
  },
  {
    icon: Tv,
    title: 'Stream-ready overlays',
    description:
      'Drop a transparent overlay URL into OBS. Five broadcast themes ship in v1, more on the way.',
  },
  {
    icon: Smartphone,
    title: 'Tap to score, anywhere',
    description:
      'Phone-first control surface with two tap zones, undo, server indicator, and wake-lock that holds.',
  },
  {
    icon: Share2,
    title: 'Share a link, share the score',
    description:
      'Public scoreboard URLs anyone can open. Update live as you tap. Nothing to install.',
  },
  {
    icon: Palette,
    title: 'Themes that look right on broadcast',
    description:
      'Hand-picked color palettes, typographic ribbons, minimal bug. Pick one, looks polished out of the box.',
  },
  {
    icon: Wifi,
    title: 'Offline-first PWA',
    description:
      'Venue Wi-Fi flaky? Score offline; events sync the moment you reconnect.',
  },
];

const SLIDE_MS = 5000;

/** The feature carousel beside the auth forms, from md up. */
export function AuthFeatures() {
  const [index, setIndex] = useState(0);

  // Keyed on the index, so picking a slide restarts the timer.
  useEffect(() => {
    const id = window.setTimeout(
      () => setIndex((index + 1) % FEATURES.length),
      SLIDE_MS
    );
    return () => window.clearTimeout(id);
  }, [index]);

  const feature = FEATURES[index] ?? FEATURES[0]!;
  return (
    <div className="hidden min-h-svh items-center justify-center bg-muted md:flex md:w-1/2">
      <div className="flex flex-col items-center px-12 text-center">
        <AppLogo size="xl" isEmphasized className="mb-20" />
        <div className="flex size-14 items-center justify-center rounded-xl bg-background shadow-sm">
          <feature.icon className="size-7 text-foreground" />
        </div>
        <h2
          className="mt-6 text-2xl font-bold tracking-tight"
          aria-live="polite"
        >
          {feature.title}
        </h2>
        <p className="mt-2 max-w-sm text-base text-muted-foreground">
          {feature.description}
        </p>
        <div className="mt-8 flex items-center gap-2">
          {FEATURES.map((item, i) => (
            <button
              key={item.title}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === index}
              className={cn(
                'size-2 rounded-full transition-colors',
                i === index
                  ? 'bg-foreground'
                  : 'bg-muted-foreground/30 hover:bg-muted-foreground/50'
              )}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
