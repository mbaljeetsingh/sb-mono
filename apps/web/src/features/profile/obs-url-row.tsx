import { Check, Copy, Pencil, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { DYNAMIC_URL_NAME_MAX, type DynamicUrl } from '@/data/dynamic-urls';
import { useClipboard } from '@/hooks/use-clipboard';
import { errorMessage } from '@/lib/errors';
import { dynamicUrls } from '@/lib/match-urls';
import { publicOrigin } from '@/lib/native';

export function ObsUrlRow({
  url,
  onRename,
  onDelete,
}: {
  url: DynamicUrl;
  onRename: (name: string) => Promise<void>;
  onDelete: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const { copy, copied } = useClipboard();
  const overlayUrl = dynamicUrls(publicOrigin(), url.id).overlay;

  const copyUrl = async () => {
    if (await copy(overlayUrl)) toast.success('OBS URL copied');
    else toast.error("Couldn't copy. Select the URL and copy it instead.");
  };

  return (
    <li className="flex items-center gap-2 rounded-md border border-border bg-surface p-3">
      {isEditing ? (
        <RenameForm
          name={url.name}
          onCancel={() => setIsEditing(false)}
          onSave={async (name) => {
            await onRename(name);
            setIsEditing(false);
          }}
        />
      ) : (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">
              {url.name}
            </span>
            <span className="mt-0.5 block truncate font-mono text-[11px] text-fg-muted select-all">
              {overlayUrl}
            </span>
          </span>
          <Button variant="ghost" size="sm" onClick={() => void copyUrl()}>
            {copied ? <Check /> : <Copy />}
            Copy
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Rename ${url.name}`}
            onClick={() => setIsEditing(true)}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${url.name}`}
            onClick={onDelete}
          >
            <Trash2 />
          </Button>
        </>
      )}
    </li>
  );
}

function RenameForm({
  name,
  onSave,
  onCancel,
}: {
  name: string;
  onSave: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(name);
  const [isSaving, setIsSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!value.trim()) return;
    setIsSaving(true);
    try {
      await onSave(value);
    } catch (error: unknown) {
      toast.error(errorMessage(error, "Couldn't rename that URL"));
      setIsSaving(false);
    }
  };

  return (
    <form
      className="flex flex-1 items-center gap-2"
      onSubmit={(event) => void submit(event)}
    >
      <Input
        aria-label="OBS URL name"
        value={value}
        maxLength={DYNAMIC_URL_NAME_MAX}
        autoFocus
        disabled={isSaving}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onCancel()}
      />
      <Button type="submit" size="sm" disabled={isSaving || !value.trim()}>
        Save
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
        Cancel
      </Button>
    </form>
  );
}
