import { Check, Copy, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import type { DynamicUrl } from '@/data/dynamic-urls';
import { useClipboard } from '@/hooks/use-clipboard';
import { dynamicUrls } from '@/lib/match-urls';
import { publicOrigin } from '@/lib/native';
import { NowShowing } from './now-showing';
import { RenameField } from './rename-field';

/**
 * One permanent OBS link: its name (rename in place), the URL to paste with
 * Copy, what's on air with the way to take it off, and Delete.
 */
export function ObsUrlRow({
  url,
  onRename,
  onClear,
  onDelete,
}: {
  url: DynamicUrl;
  onRename: (id: string, name: string) => Promise<void>;
  onClear: () => void;
  onDelete: () => void;
}) {
  const { copy, copied } = useClipboard();
  const overlayUrl = dynamicUrls(publicOrigin(), url.id).overlay;

  const copyUrl = async () => {
    if (await copy(overlayUrl)) toast.success('OBS link copied');
    else toast.error("Couldn't copy. Select the URL and copy it instead.");
  };

  return (
    <li className="flex flex-col gap-3 rounded-3xl bg-card p-4 sm:p-5">
      <div className="-mt-1 -ml-2 flex items-center gap-1">
        <RenameField key={url.id} url={url} onRename={onRename} />
        <Button
          variant="ghost"
          size="icon"
          className="size-10 shrink-0 rounded-full text-fg-muted hover:text-destructive"
          aria-label={`Delete ${url.name}`}
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      </div>
      <div className="flex items-center gap-2 rounded-xl bg-muted py-1.5 pr-1.5 pl-3">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-fg-muted select-all">
          {overlayUrl}
        </span>
        <Button
          variant="secondary"
          size="sm"
          className="h-9 shrink-0 bg-card px-3.5 hover:bg-card/70"
          onClick={() => void copyUrl()}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <NowShowing matchId={url.current_match_id} onClear={onClear} />
    </li>
  );
}
