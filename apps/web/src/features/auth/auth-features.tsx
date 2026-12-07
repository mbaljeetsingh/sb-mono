import { useEffect, useState } from 'react';
import { AppLogo } from '@/components/app-logo';
import { Court } from '@/features/court/court';
import { openingSeat } from '@/features/court/court-seat';
import { cn } from '@/lib/utils';
import { AUTH_SLIDES, slideNames } from './auth-slides';

const SLIDE_MS = 5000;
const SEAT = openingSeat('A');

/**
 * The panel beside the auth forms, from md up: the Floor court, drawn for a
 * different sport on each slide, with what the app does under it.
 */
export function AuthFeatures() {
  const [index, setIndex] = useState(0);

  // Keyed on the index, so picking a slide restarts the timer.
  useEffect(() => {
    const id = window.setTimeout(
      () => setIndex((index + 1) % AUTH_SLIDES.length),
      SLIDE_MS
    );
    return () => window.clearTimeout(id);
  }, [index]);

  const slide = AUTH_SLIDES[index] ?? AUTH_SLIDES[0]!;
  return (
    <div className="hidden p-3 md:flex md:w-1/2 lg:w-[55%] [@media(max-height:599px)]:hidden">
      <div className="flex w-full flex-col rounded-[2rem] bg-card px-8 pt-7 pb-9 lg:px-12">
        <AppLogo size="lg" isEmphasized className="self-start" />
        {/* Decorative: a picture of the court, not something to tap. */}
        <div aria-hidden="true" inert className="relative my-8 min-h-0 flex-1">
          <Court
            key={slide.sport}
            sport={slide.sport}
            isDoubles={slide.isDoubles}
            orientation="landscape"
            nearSide="A"
            mode="scoring"
            seat={SEAT}
            names={slideNames(slide.isDoubles)}
            scores={slide.scores}
            className="animate-in duration-500 fade-in"
          />
        </div>
        <div className="max-w-md">
          <h2
            className="text-[28px] leading-tight font-bold tracking-tight"
            aria-live="polite"
          >
            {slide.title}
          </h2>
          <p className="mt-2 text-base text-fg-muted">{slide.description}</p>
          <div className="mt-6 flex items-center gap-1">
            {AUTH_SLIDES.map((item, i) => (
              <button
                key={item.title}
                type="button"
                aria-label={`Show slide ${i + 1}: ${item.title}`}
                aria-current={i === index}
                className="group flex h-6 items-center px-1"
                onClick={() => setIndex(i)}
              >
                <span
                  className={cn(
                    'block h-1.5 rounded-full transition-all',
                    i === index
                      ? 'w-6 bg-foreground'
                      : 'w-1.5 bg-border-strong group-hover:bg-fg-subtle'
                  )}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
