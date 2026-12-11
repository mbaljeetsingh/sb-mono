import type { AppPlatform, HapticKind } from '@sb/app';
import { toast } from '@/components/ui/toast';
import { copyText } from '@/hooks/use-clipboard';
import { webPrefs } from '@/hooks/use-local-storage';
import { isNative, publicOrigin } from '@/lib/native';
import { nativeHaptic, nativeShareUrl } from './native-shell';

// What @sb/app's shared hooks need from the browser (and the Capacitor shell).

const BUZZ: Record<HapticKind, number> = { point: 10, undo: 20, select: 10 };

function vibrate(ms: number) {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    navigator.vibrate(ms);
  } catch {
    // Not allowed here (iframe, no user gesture yet): never worth a toast.
  }
}

async function shareUrl(url: string, title: string) {
  if (typeof navigator.share !== 'function') return 'unavailable' as const;
  try {
    await navigator.share({ url, title });
    return 'shared' as const;
  } catch (error: unknown) {
    return error instanceof DOMException && error.name === 'AbortError'
      ? ('dismissed' as const)
      : ('unavailable' as const);
  }
}

export const webPlatform: AppPlatform = {
  prefs: webPrefs,
  toast: (kind, message) => toast[kind](message),
  haptic: (kind) => (isNative ? nativeHaptic(kind) : vibrate(BUZZ[kind])),
  get publicOrigin() {
    return publicOrigin();
  },
  copyText,
  shareUrl: isNative ? nativeShareUrl : shareUrl,
};
