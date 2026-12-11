import { toast } from '@/components/ui/toast';
import { copyText } from '@/hooks/use-clipboard';

/** The system share sheet with text (WhatsApp is one tap away on phones),
 *  else copy it. */
export async function shareText(text: string, what: string) {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({ text });
      return;
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  if (await copyText(text)) toast.success(`${what} copied`);
  else toast.error(`Couldn't copy the ${what.toLowerCase()}`);
}
