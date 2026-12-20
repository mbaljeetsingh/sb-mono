import { create } from 'zustand';

// Where the app's live update stands (app/live-update.ts is the only writer),
// for the More sheet's version line. Unknown until the first check finishes,
// and on the web, which updates through its service worker instead.
export type LiveUpdateStatus = 'unknown' | 'current' | 'ready';

export const useLiveUpdateStore = create<{
  status: LiveUpdateStatus;
  /** The running bundle's id (native-build.json), shown beside the version. */
  bundleId: string | null;
  set: (state: { status?: LiveUpdateStatus; bundleId?: string }) => void;
}>()((set) => ({
  status: 'unknown',
  bundleId: null,
  set: (state) => set(state),
}));
