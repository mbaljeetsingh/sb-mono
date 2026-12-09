import { useEffect, useState } from 'react';

/** The current time in ms, re-read every `intervalMs`: for clocks (break
 *  countdowns, "5 min ago") that tick without re-rendering the screen. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
