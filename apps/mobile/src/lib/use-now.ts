import { useEffect, useState } from 'react';

/** The current time, refreshed every `intervalMs`: for clocks (the break and
 *  interval countdowns) that should tick without re-rendering the screen. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
