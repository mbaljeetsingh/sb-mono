import { useState } from 'react';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { DYNAMIC_URL_NAME_MAX, type DynamicUrl } from '@/data/dynamic-urls';

/** A local draft, committed on blur or Enter rather than per keystroke. */
export function RenameField({
  url,
  onRename,
}: {
  url: DynamicUrl;
  onRename: (id: string, name: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(url.name);

  const commit = async () => {
    const next = draft.trim();
    if (!next || next === url.name) {
      setDraft(url.name);
      return;
    }
    try {
      await onRename(url.id, next);
    } catch (error: unknown) {
      console.warn('[dynamic-url] rename failed', error);
      toast.error("Couldn't rename");
      setDraft(url.name);
    }
  };

  return (
    <Field>
      <FieldLabel htmlFor="dynamic-url-name">Name</FieldLabel>
      <Input
        id="dynamic-url-name"
        value={draft}
        maxLength={DYNAMIC_URL_NAME_MAX}
        placeholder="e.g. MacBook Air 13 stream"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
      />
      <FieldDescription>
        Only you see this. Renaming doesn't change the URL, so what's already in
        OBS keeps working.
      </FieldDescription>
    </Field>
  );
}
