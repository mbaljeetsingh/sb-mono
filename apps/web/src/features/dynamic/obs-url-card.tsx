import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { copyText } from '@/hooks/use-clipboard';
import { dynamicUrls } from '@/lib/match-urls';
import { publicOrigin } from '@/lib/native';

/** The permanent OBS link: pasted once, never again. */
export function ObsUrlCard({ dynamicId }: { dynamicId: string }) {
  const url = dynamicUrls(publicOrigin(), dynamicId).overlay;
  const copy = async () => {
    if (await copyText(url)) toast.success('OBS URL copied');
    else toast.error("Couldn't copy. Select the URL and copy it.");
  };
  return (
    <div className="rounded-lg bg-brand p-4 text-brand-foreground">
      <p className="text-[10px] font-semibold tracking-[0.1em] uppercase opacity-85">
        Your permanent OBS URL
      </p>
      <p className="mt-1.5 font-mono text-sm break-all select-text">{url}</p>
      <div className="mt-3 flex items-center gap-2">
        <Button
          size="sm"
          className="bg-white text-brand hover:bg-white/90"
          onClick={() => void copy()}
        >
          Copy
        </Button>
        <span className="font-mono text-[11px] opacity-85">
          paste once into OBS, never again
        </span>
      </div>
    </div>
  );
}
