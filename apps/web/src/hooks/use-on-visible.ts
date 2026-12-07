import { type RefObject, useEffect, useEffectEvent } from 'react';

/** Call `onVisible` whenever the element scrolls within `marginPx` of view. */
export function useOnVisible(
  ref: RefObject<Element | null>,
  onVisible: () => void,
  {
    enabled = true,
    marginPx = 200,
  }: { enabled?: boolean; marginPx?: number } = {}
) {
  const handle = useEffectEvent(onVisible);
  // biome-ignore lint/correctness/useExhaustiveDependencies: an effect event is never a dependency; biome 1.9 predates useEffectEvent.
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) handle();
      },
      { rootMargin: `${marginPx}px` }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, enabled, marginPx]);
}
