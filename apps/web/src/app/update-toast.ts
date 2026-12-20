import type { AnyRouter } from '@tanstack/react-router';
import { toast } from '@/components/ui/toast';
import { isNative } from '@/lib/native';

const UPDATE_TOAST_ID = 'app-update';

/**
 * Pages whose route sets `staticData.hidesUpdateToast` (the match page,
 * overlays, render) show no update toast: the court is being tapped and the
 * TV board and overlays are on show.
 */
export function hidesUpdateToast(router: AnyRouter): boolean {
  return router.state.matches.some(
    (match) => match.staticData.hidesUpdateToast
  );
}

/**
 * Offers the new version: the web reloads onto a new deploy, the app reloads
 * onto a downloaded bundle (Update now). Shown nowhere `hidesUpdateToast` is set.
 */
export function offerUpdate(router: AnyRouter, onReload: () => void) {
  if (hidesUpdateToast(router)) return;
  toast('New version available', {
    id: UPDATE_TOAST_ID,
    description: isNative
      ? 'Takes a second, and you stay on this page.'
      : 'Reload to get the latest Scoreboard.',
    duration: Infinity,
    action: {
      label: isNative ? 'Update now' : 'Reload',
      onAction: () => {
        if (!hidesUpdateToast(router)) onReload();
      },
    },
  });
}

/**
 * The app keeps its toast across navigation (the web reloads instead), so an
 * update offered on setup is taken away once the court, an overlay or render
 * opens. Returns the subscription's removal.
 */
export function hideUpdateOnHiddenRoutes(router: AnyRouter): () => void {
  return router.subscribe('onResolved', () => {
    if (hidesUpdateToast(router)) toast.dismiss(UPDATE_TOAST_ID);
  });
}
