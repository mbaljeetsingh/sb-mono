import { Pencil } from 'lucide-react';
import { useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { DYNAMIC_URL_NAME_MAX, type DynamicUrl } from '@/data/dynamic-urls';

/**
 * The link's name as an inline field: it reads as a title until focused.
 * A local draft, committed on blur or Enter rather than per keystroke.
 * Renaming never changes the URL, so what's in OBS keeps working.
 */
export function RenameField({
  url,
  onRename,
}: {
  url: DynamicUrl;
  onRename: (id: string, name: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(url.name);
  // Escape blurs to cancel, and blur commits; the draft it reset hasn't
  // re-rendered yet, so the blur must be told to skip.
  const isCancelling = useRef(false);

  const commit = async () => {
    if (isCancelling.current) {
      isCancelling.current = false;
      return;
    }
    const next = draft.trim();
    if (!next || next === url.name) {
      setDraft(url.name);
      return;
    }
    try {
      await onRename(url.id, next);
      toast.success('Renamed. The link itself is unchanged.');
    } catch (error: unknown) {
      console.warn('[dynamic-url] rename failed', error);
      toast.error("Couldn't rename");
      setDraft(url.name);
    }
  };

  return (
    <div className="group/name relative flex min-w-0 flex-1 items-center">
      <Input
        aria-label="Name of this OBS link"
        value={draft}
        maxLength={DYNAMIC_URL_NAME_MAX}
        placeholder="e.g. Court 1 stream"
        className="h-10 border-transparent bg-transparent pr-9 pl-2 text-base font-semibold shadow-none hover:bg-muted focus-visible:bg-background dark:bg-transparent"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') {
            isCancelling.current = true;
            setDraft(url.name);
            event.currentTarget.blur();
          }
        }}
      />
      <Pencil
        aria-hidden="true"
        className="pointer-events-none absolute right-3 size-3.5 text-fg-subtle group-focus-within/name:hidden"
      />
    </div>
  );
}
