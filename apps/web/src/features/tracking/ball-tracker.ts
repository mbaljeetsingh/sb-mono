/** In a module of its own: a build without tracking leaves it out, and the
 *  worker with it. */
export const startBallTracker = () =>
  new Worker(new URL('./ball-tracker.worker.ts', import.meta.url), {
    type: 'module',
  });
