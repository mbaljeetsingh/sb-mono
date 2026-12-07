import { toast } from '@/components/ui/toast';
import { copyText } from '@/hooks/use-clipboard';

/** The system share sheet where there is one (phones), else copy. */
export async function shareLink(url: string, title: string) {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ url, title });
      return;
    } catch (error: unknown) {
      // Dismissed: nothing to do. Anything else falls back to copying.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  if (await copyText(url)) toast.success('Link copied');
  else toast.error("Couldn't copy. Select the link and copy it.");
}

export async function copyLink(url: string, what: string) {
  if (await copyText(url)) toast.success(`${what} copied`);
  else toast.error(`Couldn't copy the ${what.toLowerCase()}`);
}
