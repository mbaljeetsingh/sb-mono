import { Link } from '@tanstack/react-router';
import { Check, Copy, Settings2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import type { DynamicUrl } from '@/data/dynamic-urls';
import { useClipboard } from '@/hooks/use-clipboard';
import { dynamicUrls } from '@/lib/match-urls';
import { publicOrigin } from '@/lib/native';

/** One OBS URL: copy it, manage it on /d/{id} (rename, what's on air), delete. */
export function ObsUrlRow({
  url,
  onDelete,
}: {
  url: DynamicUrl;
  onDelete: () => void;
}) {
  const { copy, copied } = useClipboard();
  const overlayUrl = dynamicUrls(publicOrigin(), url.id).overlay;

  const copyUrl = async () => {
    if (await copy(overlayUrl)) toast.success('OBS URL copied');
    else toast.error("Couldn't copy. Select the URL and copy it instead.");
  };

  return (
    <li className="flex items-center gap-2 rounded-md border border-border bg-surface p-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{url.name}</span>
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
        aria-label={`Manage ${url.name}`}
        render={<Link to="/d/$id" params={{ id: url.id }} />}
      >
        <Settings2 />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${url.name}`}
        onClick={onDelete}
      >
        <Trash2 />
      </Button>
    </li>
  );
}
